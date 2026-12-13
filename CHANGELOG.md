# Changelog

## [0.3.0](https://github.com/DolphinSlicer/DolphinSlicer/compare/v0.2.0...v0.3.0) (2026-12-13)


### Features

* import STEP files ([#36](https://github.com/DolphinSlicer/DolphinSlicer/issues/36)) ([fc471fe](https://github.com/DolphinSlicer/DolphinSlicer/commit/fc471fe163fa77ef6b5c4d4013f0b58085a7f8f8))

## [0.2.0](https://github.com/DolphinSlicer/DolphinSlicer/compare/v0.1.0...v0.2.0) (2026-12-02)


### Features

* a context menu on library models with Download ([#27](https://github.com/DolphinSlicer/DolphinSlicer/issues/27)) ([9e3fe2b](https://github.com/DolphinSlicer/DolphinSlicer/commit/9e3fe2b635805532a915e36e37698a25579c52e8))
* add primitives (cube, cylinder, sphere, cone, disc, torus) to the plate ([#32](https://github.com/DolphinSlicer/DolphinSlicer/issues/32)) ([09b039f](https://github.com/DolphinSlicer/DolphinSlicer/commit/09b039f5c274bdf01d56ba941ce8a9a557888916))
* add support blockers and enforcers as shapes ([#24](https://github.com/DolphinSlicer/DolphinSlicer/issues/24)) ([9e09e60](https://github.com/DolphinSlicer/DolphinSlicer/commit/9e09e604f69e542a198d434350ebca8a7d16ecf2))
* discard a preset's changes from the Printer & material card ([#29](https://github.com/DolphinSlicer/DolphinSlicer/issues/29)) ([aeee129](https://github.com/DolphinSlicer/DolphinSlicer/commit/aeee129e3502901bef7ca676e9b5e43b6ba6b67b))
* play a layer back in the preview, with a nozzle marker ([#31](https://github.com/DolphinSlicer/DolphinSlicer/issues/31)) ([53e77a7](https://github.com/DolphinSlicer/DolphinSlicer/commit/53e77a72e76a92c49ff1b18a5e5c273289b32fb5))
* save plates as 3MF projects and open them with their settings ([#26](https://github.com/DolphinSlicer/DolphinSlicer/issues/26)) ([e29f6a4](https://github.com/DolphinSlicer/DolphinSlicer/commit/e29f6a41d6b494adfb71e255ddad6f17ac207ea3))
* show and edit the support blockers and enforcers of 3MF projects ([#25](https://github.com/DolphinSlicer/DolphinSlicer/issues/25)) ([15e55bd](https://github.com/DolphinSlicer/DolphinSlicer/commit/15e55bdb6c0653c979cf95870633548fb3a2cb5d))
* the app's own dropdown for fields with suggestions ([#21](https://github.com/DolphinSlicer/DolphinSlicer/issues/21)) ([af9d9c6](https://github.com/DolphinSlicer/DolphinSlicer/commit/af9d9c6f4fc3799123e3849d445a662a8c5455bd))


### Bug Fixes

* hide the drop overlay when a file drag leaves the window ([#30](https://github.com/DolphinSlicer/DolphinSlicer/issues/30)) ([2c9bcd5](https://github.com/DolphinSlicer/DolphinSlicer/commit/2c9bcd50da2dca32cf96fd860290864cbb5d2a46))
* make the e2e tests pass and run them in CI ([#22](https://github.com/DolphinSlicer/DolphinSlicer/issues/22)) ([5c84c65](https://github.com/DolphinSlicer/DolphinSlicer/commit/5c84c657def1553ed813fbfc0585301b5dd40d9e))
* open the printer-hosted app at /dolphin without the slash ([#19](https://github.com/DolphinSlicer/DolphinSlicer/issues/19)) ([21134aa](https://github.com/DolphinSlicer/DolphinSlicer/commit/21134aaac95da6709eabdf3be382746d2c4a875b))
* scale, mirror and turn an object's instances together ([#34](https://github.com/DolphinSlicer/DolphinSlicer/issues/34)) ([90ad957](https://github.com/DolphinSlicer/DolphinSlicer/commit/90ad957a4583502b44801a2b1ba9cc64eea701a8))
* show the nozzle marker only while a layer is played or scrubbed ([#33](https://github.com/DolphinSlicer/DolphinSlicer/issues/33)) ([11d808c](https://github.com/DolphinSlicer/DolphinSlicer/commit/11d808ccadd3df335ef8b51544e0cc1938884538))


### Performance Improvements

* sync with Google Drive several files at a time ([#23](https://github.com/DolphinSlicer/DolphinSlicer/issues/23)) ([771630c](https://github.com/DolphinSlicer/DolphinSlicer/commit/771630cd1afc76693496328c0eda9079e0d29d67))

## 0.1.0 (2026-11-25)


### Features

* a workbench look in place of the generic web-app style ([#14](https://github.com/DolphinSlicer/DolphinSlicer/issues/14)) ([e9660f6](https://github.com/DolphinSlicer/DolphinSlicer/commit/e9660f6bc7bcb5b2a8ff442e11dabd725827957f))
* add an MCP server for AI assistants ([#7](https://github.com/DolphinSlicer/DolphinSlicer/issues/7)) ([ce0b237](https://github.com/DolphinSlicer/DolphinSlicer/commit/ce0b237c95aeaf5a136bdf5939d5096160fe5f64))
* choose which settings appear in quick settings ([#12](https://github.com/DolphinSlicer/DolphinSlicer/issues/12)) ([f49e1e0](https://github.com/DolphinSlicer/DolphinSlicer/commit/f49e1e0ce67fd21da72393780497868fdc138035))
* publish self-hosted builds with each release ([#16](https://github.com/DolphinSlicer/DolphinSlicer/issues/16)) ([889b417](https://github.com/DolphinSlicer/DolphinSlicer/commit/889b417648e7086803843d2dc1c2fb9d2a0e2825))
* quick search with Cmd+F / Ctrl+F ([#10](https://github.com/DolphinSlicer/DolphinSlicer/issues/10)) ([76706bc](https://github.com/DolphinSlicer/DolphinSlicer/commit/76706bcb85454f93b66d472226d7c03393984435))
* quick settings card in the sidebar ([#9](https://github.com/DolphinSlicer/DolphinSlicer/issues/9)) ([8a23209](https://github.com/DolphinSlicer/DolphinSlicer/commit/8a23209b728aa3f1d37d53b11680dee9d55f9c14))
* store presets and models on the server when self-hosting ([#15](https://github.com/DolphinSlicer/DolphinSlicer/issues/15)) ([98dc486](https://github.com/DolphinSlicer/DolphinSlicer/commit/98dc4864f18a001c98e8c0e528c40457e5b321cc))


### Bug Fixes

* animate dialogs when they close ([#11](https://github.com/DolphinSlicer/DolphinSlicer/issues/11)) ([55a0e72](https://github.com/DolphinSlicer/DolphinSlicer/commit/55a0e723e43fdec5ed3acd0fb9d940cb240f373b))
* load presets from Drive while others have unsaved edits ([#13](https://github.com/DolphinSlicer/DolphinSlicer/issues/13)) ([d438668](https://github.com/DolphinSlicer/DolphinSlicer/commit/d438668655e1c0f8cb80c44150c5e24d1a054823))
