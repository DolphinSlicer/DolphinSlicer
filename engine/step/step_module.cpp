// STEP import for DolphinSlicer: OpenCASCADE reads a STEP file and meshes its solids, as
// OrcaSlicer's Format/STEP.cpp does (Step::load, getNamedSolids, Step::mesh), into a small binary
// the app turns into one object with a part per solid. Kept out of the slicing engine because
// OpenCASCADE would make it far larger, and most sessions never open a STEP file.
// SPDX-License-Identifier: AGPL-3.0-or-later
#include <BRepBuilderAPI_Transform.hxx>
#include <BRepMesh_IncrementalMesh.hxx>
#include <BRep_Tool.hxx>
#include <IFSelect_ReturnStatus.hxx>
#include <NCollection_Sequence.hxx>
#include <Poly_Triangulation.hxx>
#include <STEPCAFControl_Reader.hxx>
#include <Standard_Failure.hxx>
#include <TCollection_AsciiString.hxx>
#include <TDF_Label.hxx>
#include <TDataStd_Name.hxx>
#include <TDocStd_Document.hxx>
#include <TopExp_Explorer.hxx>
#include <TopoDS.hxx>
#include <TopoDS_Builder.hxx>
#include <TopoDS_Compound.hxx>
#include <XCAFApp_Application.hxx>
#include <XCAFDoc_DocumentTool.hxx>
#include <XCAFDoc_ShapeTool.hxx>

#include <cstdint>
#include <cstring>
#include <fstream>
#include <string>
#include <unordered_map>
#include <vector>

namespace {

std::string g_error;
std::vector<uint8_t> g_out;

struct NamedSolid {
    TopoDS_Shape solid;
    std::string  name;
};

// StepPreProcessor::isUtf8
bool is_utf8(const std::string &str)
{
    size_t i = 0;
    while (i < str.length()) {
        const unsigned char lead = static_cast<unsigned char>(str[i]);
        if ((lead & 0x80) == 0x00) {
            i++;
            continue;
        }
        size_t num = 0;
        for (unsigned char mask = 0x80; mask && (lead & mask); mask >>= 1) num++;
        if (num < 2 || num > 4 || i + num > str.length()) return false;
        i++;
        for (size_t j = 0; j < num - 1; j++, i++)
            if ((static_cast<unsigned char>(str[i]) & 0xc0) != 0x80) return false;
    }
    return true;
}

bool is_utf8_file(const char *path)
{
    std::ifstream in(path, std::ios::binary);
    std::string   line;
    while (std::getline(in, line))
        if (!is_utf8(line)) return false;
    return true;
}

// getNamedSolids
void get_named_solids(const TopLoc_Location &location, unsigned int &id, const Handle(XCAFDoc_ShapeTool) & shapeTool,
                      const TDF_Label label, std::vector<NamedSolid> &namedSolids, bool isSplitCompound)
{
    TDF_Label referredLabel{label};
    if (shapeTool->IsReference(label)) shapeTool->GetReferredShape(label, referredLabel);

    std::string name;
    Handle(TDataStd_Name) shapeName;
    if (referredLabel.FindAttribute(TDataStd_Name::GetID(), shapeName) || label.FindAttribute(TDataStd_Name::GetID(), shapeName))
        name = TCollection_AsciiString(shapeName->Get()).ToCString();
    if (name == "" || !is_utf8(name)) name = std::to_string(id++);
    const std::string fullName{name};

    TopLoc_Location localLocation = location * shapeTool->GetLocation(label);
    NCollection_Sequence<TDF_Label> components;
    if (shapeTool->GetComponents(referredLabel, components)) {
        for (int compIndex = 1; compIndex <= components.Length(); ++compIndex)
            get_named_solids(localLocation, id, shapeTool, components.Value(compIndex), namedSolids, isSplitCompound);
        return;
    }
    TopoDS_Shape shape;
    TopExp_Explorer explorer;
    shapeTool->GetShape(referredLabel, shape);
    BRepBuilderAPI_Transform transform(shape, localLocation, true);
    int i = 0;
    switch (shape.ShapeType()) {
    case TopAbs_COMPOUND:
    case TopAbs_COMPSOLID:
        if (!isSplitCompound) {
            namedSolids.push_back({transform.Shape(), fullName});
        } else {
            for (explorer.Init(transform.Shape(), TopAbs_SOLID); explorer.More(); explorer.Next())
                namedSolids.push_back({TopoDS::Solid(explorer.Current()), fullName + "-SOLID-" + std::to_string(++i)});
            // Surface models have no solids: each shell outside a solid is a part, and loose faces stay together.
            i = 0;
            for (explorer.Init(transform.Shape(), TopAbs_SHELL, TopAbs_SOLID); explorer.More(); explorer.Next())
                namedSolids.push_back({explorer.Current(), fullName + "-SHELL-" + std::to_string(++i)});
            TopoDS_Compound loose_faces;
            TopoDS_Builder  builder;
            builder.MakeCompound(loose_faces);
            bool has_loose_faces = false;
            for (explorer.Init(transform.Shape(), TopAbs_FACE, TopAbs_SHELL); explorer.More(); explorer.Next()) {
                builder.Add(loose_faces, explorer.Current());
                has_loose_faces = true;
            }
            if (has_loose_faces) namedSolids.push_back({loose_faces, fullName});
        }
        break;
    case TopAbs_SOLID: namedSolids.push_back({TopoDS::Solid(transform.Shape()), fullName}); break;
    case TopAbs_SHELL: namedSolids.push_back({TopoDS::Shell(transform.Shape()), fullName}); break;
    default: break;
    }
}

template<class T> void put(const T &v)
{
    const auto *b = reinterpret_cast<const uint8_t *>(&v);
    g_out.insert(g_out.end(), b, b + sizeof(T));
}

struct Key {
    float x, y, z;
    bool operator==(const Key &o) const { return std::memcmp(this, &o, sizeof(Key)) == 0; }
};
struct KeyHash {
    size_t operator()(const Key &k) const
    {
        uint32_t a[3];
        std::memcpy(a, &k, sizeof a);
        return (size_t(a[0]) * 73856093u) ^ (size_t(a[1]) * 19349663u) ^ (size_t(a[2]) * 83492791u);
    }
};

// Step::mesh for one solid: BRepMesh's triangulation of every face as float facets, the facets'
// equal corners shared and the facets with two equal corners dropped (TriangleMesh::from_stl
// does the same with the STL facets desktop builds). False when it has no triangles.
bool mesh_solid(const NamedSolid &s, double linear_deflection, double angle_deflection)
{
    BRepMesh_IncrementalMesh mesh(s.solid, linear_deflection, false, angle_deflection, true);
    std::vector<float>    verts;
    std::vector<uint32_t> tris;
    std::unordered_map<Key, uint32_t, KeyHash> index;
    for (TopExp_Explorer face(s.solid, TopAbs_FACE); face.More(); face.Next()) {
        TopLoc_Location loc;
        Handle(Poly_Triangulation) tri = BRep_Tool::Triangulation(TopoDS::Face(face.Current()), loc);
        if (tri.IsNull()) continue;
        const gp_Trsf trsf = loc.Transformation();
        std::vector<uint32_t> ids(tri->NbNodes());
        for (int n = 1; n <= tri->NbNodes(); ++n) {
            gp_Pnt p = tri->Node(n);
            p.Transform(trsf);
            const Key k{float(p.X()), float(p.Y()), float(p.Z())};
            auto [it, added] = index.emplace(k, uint32_t(verts.size() / 3));
            if (added) verts.insert(verts.end(), {k.x, k.y, k.z});
            ids[n - 1] = it->second;
        }
        const bool reversed = face.Current().Orientation() == TopAbs_REVERSED;
        for (int t = 1; t <= tri->NbTriangles(); ++t) {
            int a, b, c;
            tri->Triangle(t).Get(a, b, c);
            if (reversed) std::swap(b, c);
            const uint32_t A = ids[a - 1], B = ids[b - 1], C = ids[c - 1];
            if (A == B || B == C || A == C) continue;
            tris.insert(tris.end(), {A, B, C});
        }
    }
    if (tris.empty()) return false;
    put(uint32_t(s.name.size()));
    g_out.insert(g_out.end(), s.name.begin(), s.name.end());
    put(uint32_t(verts.size() / 3));
    put(uint32_t(tris.size() / 3));
    const auto *v = reinterpret_cast<const uint8_t *>(verts.data());
    g_out.insert(g_out.end(), v, v + verts.size() * sizeof(float));
    const auto *t = reinterpret_cast<const uint8_t *>(tris.data());
    g_out.insert(g_out.end(), t, t + tris.size() * sizeof(uint32_t));
    return true;
}

} // namespace

extern "C" {

/* Read and mesh a STEP file. Returns the parts, or null (step_error says why):
 *   u32 nparts, then per part u32 namelen, name (UTF-8), u32 nverts, u32 ntris,
 *   f32 xyz[nverts], u32 idx[3*ntris]; little-endian. step_size gives the byte count. */
const uint8_t *step_read(const char *path, double linear_deflection, double angle_deflection, int split_compound)
{
    g_error.clear();
    g_out.clear();
    g_out.shrink_to_fit();
    try {
        if (!is_utf8_file(path)) {
            g_error = "not-utf8";
            return nullptr;
        }
        Handle(XCAFApp_Application) app = XCAFApp_Application::GetApplication();
        Handle(TDocStd_Document) doc;
        app->NewDocument(TCollection_ExtendedString("BinXCAF"), doc);
        STEPCAFControl_Reader reader;
        reader.SetNameMode(true);
        if (reader.ReadFile(path) != IFSelect_RetDone || !reader.Transfer(doc)) {
            app->Close(doc);
            g_error = "load";
            return nullptr;
        }
        Handle(XCAFDoc_ShapeTool) shapeTool = XCAFDoc_DocumentTool::ShapeTool(doc->Main());
        NCollection_Sequence<TDF_Label> top;
        shapeTool->GetFreeShapes(top);
        std::vector<NamedSolid> solids;
        unsigned int id{1};
        for (int i = 1; i <= top.Length(); ++i)
            get_named_solids(TopLoc_Location{}, id, shapeTool, top.Value(i), solids, split_compound != 0);
        put(uint32_t(0));
        uint32_t parts = 0;
        for (const NamedSolid &s : solids) parts += mesh_solid(s, linear_deflection, angle_deflection);
        std::memcpy(g_out.data(), &parts, sizeof parts);
        app->Close(doc);
        if (parts == 0) {
            g_error = "mesh";
            return nullptr;
        }
        return g_out.data();
    } catch (const std::bad_alloc &) {
        g_error = "oom";
    } catch (const Standard_Failure &e) {
        g_error = std::string("load: ") + (e.GetMessageString() ? e.GetMessageString() : "OpenCASCADE error");
    } catch (const std::exception &e) {
        g_error = std::string("load: ") + e.what();
    }
    g_out.clear();
    return nullptr;
}

uint32_t step_size() { return uint32_t(g_out.size()); }
const char *step_error() { return g_error.c_str(); }
}
