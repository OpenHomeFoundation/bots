# Changelog

## [0.17.1](https://github.com/OpenHomeFoundation/bots/compare/v0.17.0...v0.17.1) (2026-12-30)


### 🐛 Bug fixes

* **cla:** re-check all open PRs of a contributor who signs ([#270](https://github.com/OpenHomeFoundation/bots/issues/270)) ([d309531](https://github.com/OpenHomeFoundation/bots/commit/d3095318620e61e27e39c9fc3cd99f416daa6b48))
* **core:** require docs for new platforms when a PR is opened ([#269](https://github.com/OpenHomeFoundation/bots/issues/269)) ([bda6daf](https://github.com/OpenHomeFoundation/bots/commit/bda6dafd55f03fbfe857330ed242bc5571cb6a8c))
* **github:** report ha-bot after the bot's own update-branch ([#268](https://github.com/OpenHomeFoundation/bots/issues/268)) ([b48ff05](https://github.com/OpenHomeFoundation/bots/commit/b48ff053ff091aa9804ea3edd767c87f9386fa28))

## [0.17.0](https://github.com/OpenHomeFoundation/bots/compare/v0.16.1...v0.17.0) (2026-12-29)


### ✨ New features

* **github:** explain drafting only to first-time contributors ([#266](https://github.com/OpenHomeFoundation/bots/issues/266)) ([c33b6f2](https://github.com/OpenHomeFoundation/bots/commit/c33b6f243a36e5bc15420874608aef1ad9fc5556))
* **installer:** check the PR template and label PRs by type of change ([#267](https://github.com/OpenHomeFoundation/bots/issues/267)) ([81442ba](https://github.com/OpenHomeFoundation/bots/commit/81442baea973d9af6e00a1b4ca34e765341adbd2))


### 🧰 Maintenance

* **deps:** update all non-major dependencies ([#264](https://github.com/OpenHomeFoundation/bots/issues/264)) ([409c495](https://github.com/OpenHomeFoundation/bots/commit/409c4953fcc1d41998b9a532a45091ca6cebf122))
* **deps:** update dependency @biomejs/biome to v2.6.12 ([#263](https://github.com/OpenHomeFoundation/bots/issues/263)) ([da4107c](https://github.com/OpenHomeFoundation/bots/commit/da4107ceca3074227f0480728e9ece8748d4828f))

## [0.16.1](https://github.com/OpenHomeFoundation/bots/compare/v0.16.0...v0.16.1) (2026-12-23)


### 🐛 Bug fixes

* **github:** assign code owners one by one and as spelled ([#262](https://github.com/OpenHomeFoundation/bots/issues/262)) ([455600d](https://github.com/OpenHomeFoundation/bots/commit/455600d98e2908f0c0ff0230286e59fcb76d123a))


### 🧰 Maintenance

* **deps:** update all non-major dependencies ([#251](https://github.com/OpenHomeFoundation/bots/issues/251)) ([3fbfecc](https://github.com/OpenHomeFoundation/bots/commit/3fbfeccccd69211cf39d9368d20015ba4a8f9b26))
* update Biome in its own Renovate PR ([#260](https://github.com/OpenHomeFoundation/bots/issues/260)) ([d083c56](https://github.com/OpenHomeFoundation/bots/commit/d083c5681cb59a44fb767979415fe7f95fd0f0ed))

## [0.16.0](https://github.com/OpenHomeFoundation/bots/compare/v0.15.0...v0.16.0) (2026-12-23)


### ✨ New features

* **core:** accept split and existing config flow tests in config-flow-tests ([#186](https://github.com/OpenHomeFoundation/bots/issues/186)) ([50128d7](https://github.com/OpenHomeFoundation/bots/commit/50128d76768b4090d35ff3809fc9a71292764e43))


### 🐛 Bug fixes

* **core:** skip the title style checks on single dependency bumps ([#258](https://github.com/OpenHomeFoundation/bots/issues/258)) ([7c461ed](https://github.com/OpenHomeFoundation/bots/commit/7c461eddac704426462135573afc6c3978843455))

## [0.15.0](https://github.com/OpenHomeFoundation/bots/compare/v0.14.2...v0.15.0) (2026-12-23)


### ✨ New features

* **core:** check the titles of single dependency bumps ([#195](https://github.com/OpenHomeFoundation/bots/issues/195)) ([01f6912](https://github.com/OpenHomeFoundation/bots/commit/01f69125b1a40c8dfc304245c6daa86e466c8790))
* **github:** block companion docs PRs labelled do not merge ([#238](https://github.com/OpenHomeFoundation/bots/issues/238)) ([4b6813c](https://github.com/OpenHomeFoundation/bots/commit/4b6813c83655e5fe2d16306c01f7e7e61f6fb9f2))
* **github:** check the PR description on companion docs PRs ([#240](https://github.com/OpenHomeFoundation/bots/issues/240)) ([71a4f18](https://github.com/OpenHomeFoundation/bots/commit/71a4f18c390d35e75ee1584b1696b33ebdc249ec))
* **github:** label PRs by code owner ([#253](https://github.com/OpenHomeFoundation/bots/issues/253)) ([41b99cb](https://github.com/OpenHomeFoundation/bots/commit/41b99cb97aa46a242f0f124ce0af15cf6a029d6d))
* **github:** skip the core team in code-owner mentions ([#244](https://github.com/OpenHomeFoundation/bots/issues/244)) ([34a2a0a](https://github.com/OpenHomeFoundation/bots/commit/34a2a0ab92670e3eaef31a5d589db8f7972d595e))
* **github:** surface merge conflicts on companion docs PRs ([#239](https://github.com/OpenHomeFoundation/bots/issues/239)) ([a62c2da](https://github.com/OpenHomeFoundation/bots/commit/a62c2daefe8855e239efbf549fa87168a4f87afd))
* **io:** add a core label for pages the core team owns ([#245](https://github.com/OpenHomeFoundation/bots/issues/245)) ([3375607](https://github.com/OpenHomeFoundation/bots/commit/3375607e9d061d67bc7d02ed481a198c4fbad3a0))


### 🐛 Bug fixes

* **core:** exempt virtual integrations from the closing rule ([#256](https://github.com/OpenHomeFoundation/bots/issues/256)) ([6411ff1](https://github.com/OpenHomeFoundation/bots/commit/6411ff1db7b0162d45a68eeed73e69941b5ccb08))
* **core:** rank Top N labels by the integration a PR targets ([#131](https://github.com/OpenHomeFoundation/bots/issues/131)) ([accc648](https://github.com/OpenHomeFoundation/bots/commit/accc648726343d5cd55736d165b8f1404d176f82))


### 🚀 Enhancements

* **github:** match CODEOWNERS by lookup and parse it once ([#243](https://github.com/OpenHomeFoundation/bots/issues/243)) ([7ce53b9](https://github.com/OpenHomeFoundation/bots/commit/7ce53b902dbb8162ff2d2954a8aa5e92a47d2ad8))


### 🧰 Maintenance

* **core:** cover the core label and skipped core team mention ([#257](https://github.com/OpenHomeFoundation/bots/issues/257)) ([8cdd5e0](https://github.com/OpenHomeFoundation/bots/commit/8cdd5e091e9b347375b3849e03c243a9e1b8cd5b))

## [0.14.2](https://github.com/OpenHomeFoundation/bots/compare/v0.14.1...v0.14.2) (2026-12-21)


### 🧰 Maintenance

* **deps:** update node.js to 5f34ae8 ([#250](https://github.com/OpenHomeFoundation/bots/issues/250)) ([c5c67aa](https://github.com/OpenHomeFoundation/bots/commit/c5c67aa9d17ce1518efc3ccc09f0e8ab8e20cc4e))

## [0.14.1](https://github.com/OpenHomeFoundation/bots/compare/v0.14.0...v0.14.1) (2026-12-17)


### 🧰 Maintenance

* deploy releases to ECS through AWS OIDC ([#247](https://github.com/OpenHomeFoundation/bots/issues/247)) ([fc507ed](https://github.com/OpenHomeFoundation/bots/commit/fc507edec11152bc6ec4ffff0c344ab2fe248c68))
* release 0.14.1 ([#248](https://github.com/OpenHomeFoundation/bots/issues/248)) ([32130e7](https://github.com/OpenHomeFoundation/bots/commit/32130e79579f1076ffaedec5965253708d615c0f))

## [0.14.0](https://github.com/OpenHomeFoundation/bots/compare/v0.13.0...v0.14.0) (2026-12-16)


### ✨ New features

* **github:** block companion docs PRs waiting for release ([#237](https://github.com/OpenHomeFoundation/bots/issues/237)) ([0e56ef5](https://github.com/OpenHomeFoundation/bots/commit/0e56ef5203a8b54fe9f6ecaf214accf6d207a3cc))
* **github:** surface merge conflicts on frontend PRs ([#241](https://github.com/OpenHomeFoundation/bots/issues/241)) ([7696fe6](https://github.com/OpenHomeFoundation/bots/commit/7696fe6d06ede3c8bba84050d92bcccd9ccdc07f))


### 🧰 Maintenance

* **cla:** remove the DynamoDB migration scripts ([#234](https://github.com/OpenHomeFoundation/bots/issues/234)) ([5590677](https://github.com/OpenHomeFoundation/bots/commit/5590677c63a1a622e90a608df51f0b441a79009e))
* merge scripts/ into script/ ([#236](https://github.com/OpenHomeFoundation/bots/issues/236)) ([1ff978a](https://github.com/OpenHomeFoundation/bots/commit/1ff978a26976bbbd83cd547714b5c5985549698e))

## [0.13.0](https://github.com/OpenHomeFoundation/bots/compare/v0.12.0...v0.13.0) (2026-12-14)


### ✨ New features

* add devcontainer setup ([#215](https://github.com/OpenHomeFoundation/bots/issues/215)) ([2ec64b6](https://github.com/OpenHomeFoundation/bots/commit/2ec64b68e8c3150ecfd8f13b4b47ecc5766de48a))
* add VSCode tasks ([#216](https://github.com/OpenHomeFoundation/bots/issues/216)) ([43c8911](https://github.com/OpenHomeFoundation/bots/commit/43c8911a5feeb976abbeb5eb45ee17de0059b9d9))
* **cla:** draft PRs that fail the CLA check without a dashboard ([#228](https://github.com/OpenHomeFoundation/bots/issues/228)) ([8ca30d7](https://github.com/OpenHomeFoundation/bots/commit/8ca30d749c42c507ea7e4cc82561dc4f8204a53a))
* **core:** close PRs that add a new integration ([#212](https://github.com/OpenHomeFoundation/bots/issues/212)) ([6ffbdce](https://github.com/OpenHomeFoundation/bots/commit/6ffbdceea3a7a2e422ac7b1882a1c7406f3a2a4d))
* **core:** relax code-owner approval for dependency upgrades ([#229](https://github.com/OpenHomeFoundation/bots/issues/229)) ([96f742a](https://github.com/OpenHomeFoundation/bots/commit/96f742a720b0347e4043c9de6d262287af114692))
* **github:** add a manifest for android ([#217](https://github.com/OpenHomeFoundation/bots/issues/217)) ([feadc73](https://github.com/OpenHomeFoundation/bots/commit/feadc73d5214034e32c13f810b0b4d9a1640a26d))
* **github:** add a manifest for the companion docs ([#218](https://github.com/OpenHomeFoundation/bots/issues/218)) ([87175c4](https://github.com/OpenHomeFoundation/bots/commit/87175c479ac51df573cc4b5d8f6f7c94eed83f8e))
* **github:** add a manifest for the mobile apps push server ([#226](https://github.com/OpenHomeFoundation/bots/issues/226)) ([b9a9f77](https://github.com/OpenHomeFoundation/bots/commit/b9a9f773aa09d9c64b09fa1ad85ecd1d9875cc2d))
* **github:** check the AI policy and AI usage boxes on android ([#224](https://github.com/OpenHomeFoundation/bots/issues/224)) ([8c0541d](https://github.com/OpenHomeFoundation/bots/commit/8c0541def4ccc66e681c1c7bac96b9b7487c07f6))
* **github:** check the merge target of android PRs ([#219](https://github.com/OpenHomeFoundation/bots/issues/219)) ([a7e0298](https://github.com/OpenHomeFoundation/bots/commit/a7e029812e35e8318b0738fae3352c31053ab4a6))
* **github:** hold android and push server PRs until both are approved ([#227](https://github.com/OpenHomeFoundation/bots/issues/227)) ([658a090](https://github.com/OpenHomeFoundation/bots/commit/658a09028a8f04419cd6efa4c1cd8e255fbed6a7))
* **github:** hold android PRs that wait for the next release ([#220](https://github.com/OpenHomeFoundation/bots/issues/220)) ([221958b](https://github.com/OpenHomeFoundation/bots/commit/221958b7613c68ae613a9e85b6b40e0d544f9e29))
* **github:** require the PR template sections on android ([#223](https://github.com/OpenHomeFoundation/bots/issues/223)) ([05d1a73](https://github.com/OpenHomeFoundation/bots/commit/05d1a731b4e208ec70f8527ba151341013e137b8))
* **github:** require the PR template sections on core  ([#150](https://github.com/OpenHomeFoundation/bots/issues/150)) ([3ffcba1](https://github.com/OpenHomeFoundation/bots/commit/3ffcba17e629988b48c6eea19b9a9f61102054d6))
* **github:** surface merge conflicts on android PRs ([#225](https://github.com/OpenHomeFoundation/bots/issues/225)) ([3c6fb69](https://github.com/OpenHomeFoundation/bots/commit/3c6fb69985ff4b93060b4ede65b131d83dd1ebe7))
* **io:** label the new connectivity, AI and link sections ([#233](https://github.com/OpenHomeFoundation/bots/issues/233)) ([cd51d5e](https://github.com/OpenHomeFoundation/bots/commit/cd51d5e1e8bc31baba854401a36bfe9296c8446d))


### 🚀 Enhancements

* **github:** keep each repo's label names in labels.ts ([#214](https://github.com/OpenHomeFoundation/bots/issues/214)) ([91471c6](https://github.com/OpenHomeFoundation/bots/commit/91471c671cb3ec28edf6378a1337fb057063d735))


### 🧰 Maintenance

* **deps:** update github-actions ([#232](https://github.com/OpenHomeFoundation/bots/issues/232)) ([b7e0558](https://github.com/OpenHomeFoundation/bots/commit/b7e0558548be58a43b2de90711bddca7bb5ff918))
* **deps:** update node.js to 86e5f87 ([#231](https://github.com/OpenHomeFoundation/bots/issues/231)) ([6230701](https://github.com/OpenHomeFoundation/bots/commit/62307017494c6ce10748b7b06b6b3a09f9fad9c4))

## [0.12.0](https://github.com/OpenHomeFoundation/bots/compare/v0.11.0...v0.12.0) (2026-12-07)


### ✨ New features

* **core:** fail new-integration PRs that change files outside the integration ([#103](https://github.com/OpenHomeFoundation/bots/issues/103)) ([b37732b](https://github.com/OpenHomeFoundation/bots/commit/b37732b8367089bf2103f0939db91fe3da6fd071))
* **core:** read integration issue context from core ([#154](https://github.com/OpenHomeFoundation/bots/issues/154)) ([fcc6d30](https://github.com/OpenHomeFoundation/bots/commit/fcc6d302a31ed0303543b93bd327f93075aa08c1))
* **github:** run only opted-in rules on member release PRs ([#206](https://github.com/OpenHomeFoundation/bots/issues/206)) ([b7a1809](https://github.com/OpenHomeFoundation/bots/commit/b7a180959c3752a4d256965a924cbd04a8c6cac3))
* **github:** sweep hourly for unnoticed merge conflicts ([#197](https://github.com/OpenHomeFoundation/bots/issues/197)) ([d68fcef](https://github.com/OpenHomeFoundation/bots/commit/d68fcef932335c653afe62742c3b67984420449b))


### 🐛 Bug fixes

* **cla:** require the PR opener to have signed ([#205](https://github.com/OpenHomeFoundation/bots/issues/205)) ([274d1e9](https://github.com/OpenHomeFoundation/bots/commit/274d1e97006711145cf38372eccd17d1f42b88fc))
* **core:** count deletions towards the small-pr threshold ([#203](https://github.com/OpenHomeFoundation/bots/issues/203)) ([9fa9737](https://github.com/OpenHomeFoundation/bots/commit/9fa9737fe5597804310a968c2add49688bbcc844))
* **core:** count dot-folders towards the small-pr threshold ([#199](https://github.com/OpenHomeFoundation/bots/issues/199)) ([5d1f116](https://github.com/OpenHomeFoundation/bots/commit/5d1f1161f2e4b9137b939309afed3b667ea90643))
* **core:** judge new-integration PRs by the files they add ([#209](https://github.com/OpenHomeFoundation/bots/issues/209)) ([6eee8b6](https://github.com/OpenHomeFoundation/bots/commit/6eee8b60241acd3627a50b47f61a25f5c24df8aa))
* **github:** keep the last membership answer when a lookup fails ([#210](https://github.com/OpenHomeFoundation/bots/issues/210)) ([39ca2cf](https://github.com/OpenHomeFoundation/bots/commit/39ca2cf0eaf4a9f25a5bbf4230278502b72b7e90))
* **github:** leave unsettled merge state alone in sweeps ([#200](https://github.com/OpenHomeFoundation/bots/issues/200)) ([969ea2c](https://github.com/OpenHomeFoundation/bots/commit/969ea2c5f7ca500d9d0c06e57bbc73e1308237d7))
* **github:** only warn about merge conflicts on release PRs ([#211](https://github.com/OpenHomeFoundation/bots/issues/211)) ([22065b6](https://github.com/OpenHomeFoundation/bots/commit/22065b691957ef27433755f9c95eb75ec84721a5))


### 🧰 Maintenance

* **core:** fix the subpackage test after the outside-files check ([#201](https://github.com/OpenHomeFoundation/bots/issues/201)) ([de73cc5](https://github.com/OpenHomeFoundation/bots/commit/de73cc5808e8d2b49033ae1ac1797f2970b76a08))
* **deps:** update all non-major dependencies ([#208](https://github.com/OpenHomeFoundation/bots/issues/208)) ([f386772](https://github.com/OpenHomeFoundation/bots/commit/f38677289cd051abe17201ecd3d26c72bbda4e5d))
* **deps:** update node.js to 454d0b0 ([#207](https://github.com/OpenHomeFoundation/bots/issues/207)) ([314ce4b](https://github.com/OpenHomeFoundation/bots/commit/314ce4b6d53ad202938966ae3eece4636351a679))

## [0.11.0](https://github.com/OpenHomeFoundation/bots/compare/v0.10.0...v0.11.0) (2026-11-30)


### ✨ New features

* **core:** check the form of PR titles ([#181](https://github.com/OpenHomeFoundation/bots/issues/181)) ([bd3babb](https://github.com/OpenHomeFoundation/bots/commit/bd3babb241d0fdb589ad758297ec7590b5a9ea3f))
* **core:** fail PRs that add a config flow without config flow tests ([#106](https://github.com/OpenHomeFoundation/bots/issues/106)) ([2689456](https://github.com/OpenHomeFoundation/bots/commit/26894567bd95ad024c35959fe504b8792575c33e))
* **core:** fail PRs that add a platform and actions together ([#101](https://github.com/OpenHomeFoundation/bots/issues/101)) ([30e426d](https://github.com/OpenHomeFoundation/bots/commit/30e426d6915319fabd6df945ee8938653b5001c4))
* **core:** fail PRs that add more than one new integration ([#189](https://github.com/OpenHomeFoundation/bots/issues/189)) ([cd2247a](https://github.com/OpenHomeFoundation/bots/commit/cd2247a4fa1fe3e4f24b92c29bbe717e8a07f869))
* **core:** pass the merge target check for stacked PRs ([#183](https://github.com/OpenHomeFoundation/bots/issues/183)) ([56bd7a9](https://github.com/OpenHomeFoundation/bots/commit/56bd7a9c2e9893b5706351553412cb695d0fd6a7))
* **core:** re-evaluate stacked PRs when the PR below changes ([#194](https://github.com/OpenHomeFoundation/bots/issues/194)) ([5838ee8](https://github.com/OpenHomeFoundation/bots/commit/5838ee819677e5ddb41064abd6864149bebb52dc))
* **discord:** add ux-discussion saved message ([#182](https://github.com/OpenHomeFoundation/bots/issues/182)) ([e52bd92](https://github.com/OpenHomeFoundation/bots/commit/e52bd924fb783149f454a2c04c3436eae80e0751))
* **github:** fail new-integration PRs that add reauth or reconfigure flows ([#50](https://github.com/OpenHomeFoundation/bots/issues/50)) ([396f243](https://github.com/OpenHomeFoundation/bots/commit/396f243ac4a0e491d912afab959f73d8f260ea7e))


### 🐛 Bug fixes

* **core:** allow subentry reconfigure flows in new integrations ([#191](https://github.com/OpenHomeFoundation/bots/issues/191)) ([8d39f90](https://github.com/OpenHomeFoundation/bots/commit/8d39f9063c4eb8508400b24bfac3b755c5ce33ab))
* **core:** ignore subpackages when detecting new integrations ([#192](https://github.com/OpenHomeFoundation/bots/issues/192)) ([a9c9089](https://github.com/OpenHomeFoundation/bots/commit/a9c90899c562723144eccc05b69c949a24da7122))
* **core:** re-run the config flow tests check on edited PRs ([#193](https://github.com/OpenHomeFoundation/bots/issues/193)) ([533f995](https://github.com/OpenHomeFoundation/bots/commit/533f99561bea066142477c04abfe0a550e9bf1d1))
* **github:** skip allowBots rules on items opened by automation ([#174](https://github.com/OpenHomeFoundation/bots/issues/174)) ([7a1605f](https://github.com/OpenHomeFoundation/bots/commit/7a1605f4328e7fbd434a495de880fdf0a7c0959b))
* **supervisor:** skip the type-of-change check on bot pull requests ([#180](https://github.com/OpenHomeFoundation/bots/issues/180)) ([95ce3cc](https://github.com/OpenHomeFoundation/bots/commit/95ce3cc346b28508c49d23ef8d927ba103a3f0cf))


### 🚀 Enhancements

* **core:** rename the single-new-platform check ([#190](https://github.com/OpenHomeFoundation/bots/issues/190)) ([5a9dd23](https://github.com/OpenHomeFoundation/bots/commit/5a9dd23e7fe447a8c07f6503dd0fafc7ed001168))


### 🧰 Maintenance

* **deps:** pin dependencies ([#176](https://github.com/OpenHomeFoundation/bots/issues/176)) ([67cfe2a](https://github.com/OpenHomeFoundation/bots/commit/67cfe2a1ded0a5c72583ca861385af6f4d8eba56))
* **deps:** pin node.js to 6bd9ab4 ([#175](https://github.com/OpenHomeFoundation/bots/issues/175)) ([72b367b](https://github.com/OpenHomeFoundation/bots/commit/72b367b98e19f44f474a2d19c1b052dd2efb132e))
* **deps:** update all non-major dependencies ([#187](https://github.com/OpenHomeFoundation/bots/issues/187)) ([7c11caf](https://github.com/OpenHomeFoundation/bots/commit/7c11caf0c0814c179d49849712fd60aae8bfef88))
* **deps:** update github-actions ([#188](https://github.com/OpenHomeFoundation/bots/issues/188)) ([3fbaa67](https://github.com/OpenHomeFoundation/bots/commit/3fbaa67d8f99be15fb13a8fc2e68489c6b8785b6))

## [0.10.0](https://github.com/OpenHomeFoundation/bots/compare/v0.9.0...v0.10.0) (2026-11-19)


### ✨ New features

* **github:** stop assigning code owners on io pull requests ([#172](https://github.com/OpenHomeFoundation/bots/issues/172)) ([648238a](https://github.com/OpenHomeFoundation/bots/commit/648238a4e7bd2a42390919985f250189c4ea8588))


### 🐛 Bug fixes

* **cla:** skip the CLA check on contributors.home-assistant.io ([#170](https://github.com/OpenHomeFoundation/bots/issues/170)) ([8030584](https://github.com/OpenHomeFoundation/bots/commit/8030584b3070f04ec48d3ff0ffb7d59f8cbacac0))
* **core:** match the merged core type-of-change boxes ([#173](https://github.com/OpenHomeFoundation/bots/issues/173)) ([769538f](https://github.com/OpenHomeFoundation/bots/commit/769538f0175368873fb731caff11429ba0b8464b))

## [0.9.0](https://github.com/OpenHomeFoundation/bots/compare/v0.8.0...v0.9.0) (2026-11-19)


### ✨ New features

* **core:** add the tests and developer-tooling change types ([#167](https://github.com/OpenHomeFoundation/bots/issues/167)) ([228f05b](https://github.com/OpenHomeFoundation/bots/commit/228f05b5ad9399fba36dbb1515e38e302b3c9728))


### 🐛 Bug fixes

* **core:** count only the new integration's own platforms ([#168](https://github.com/OpenHomeFoundation/bots/issues/168)) ([e5692be](https://github.com/OpenHomeFoundation/bots/commit/e5692bef38a30753851a5adfbe0b63c935984be2))

## [0.8.0](https://github.com/OpenHomeFoundation/bots/compare/v0.7.0...v0.8.0) (2026-11-19)


### ✨ New features

* **core:** add the Tuya issue context ([#130](https://github.com/OpenHomeFoundation/bots/issues/130)) ([39e3339](https://github.com/OpenHomeFoundation/bots/commit/39e333923e5dd05a63b310e921d57fd0d00b6614))
* **github:** label docs PRs for internal integrations ([#165](https://github.com/OpenHomeFoundation/bots/issues/165)) ([7ec6b3e](https://github.com/OpenHomeFoundation/bots/commit/7ec6b3ecad4b5b08e3215c8d0093b1a0817aa6a3))
* **github:** label docs PRs for virtual integrations ([#166](https://github.com/OpenHomeFoundation/bots/issues/166)) ([65f2c3a](https://github.com/OpenHomeFoundation/bots/commit/65f2c3a87c7c8d97d2bfd515e92fcef68693cfeb))


### 🐛 Bug fixes

* **github:** derive docs PR integrations from changed pages ([#162](https://github.com/OpenHomeFoundation/bots/issues/162)) ([bcf68f9](https://github.com/OpenHomeFoundation/bots/commit/bcf68f9461d0c9909a9675ff7644975d6a05394d))
* **github:** exempt rc and metadata syncs from docs merge-target ([#163](https://github.com/OpenHomeFoundation/bots/issues/163)) ([f3d60ad](https://github.com/OpenHomeFoundation/bots/commit/f3d60adcf7984af956e8337a732845cedd2ec8a1))
* **github:** limit by-code-owner to single-integration items ([#164](https://github.com/OpenHomeFoundation/bots/issues/164)) ([9919cfe](https://github.com/OpenHomeFoundation/bots/commit/9919cfe29f846a377f0e72d2cdc6c7aaeb36e71d))

## [0.7.0](https://github.com/OpenHomeFoundation/bots/compare/v0.6.0...v0.7.0) (2026-11-12)


### ✨ New features

* **cla:** label only PRs with a missing signature ([#139](https://github.com/OpenHomeFoundation/bots/issues/139)) ([759e2d1](https://github.com/OpenHomeFoundation/bots/commit/759e2d1d0cbd9942c0e2b3f47bb4eff53aa98d76))
* **core:** name integrations in the code-owner approval row ([#158](https://github.com/OpenHomeFoundation/bots/issues/158)) ([20524d3](https://github.com/OpenHomeFoundation/bots/commit/20524d35b0a4518c7815e96c7383684de79dce27))
* **core:** relax code-owner approval for members' code quality ([#156](https://github.com/OpenHomeFoundation/bots/issues/156)) ([c0edeae](https://github.com/OpenHomeFoundation/bots/commit/c0edeae4a5ad2d80886f4afe481cc93248a83809))
* **core:** relax code-owner approval for members' tree-wide PRs ([#143](https://github.com/OpenHomeFoundation/bots/issues/143)) ([6b1f8c0](https://github.com/OpenHomeFoundation/bots/commit/6b1f8c0303d598fbe0569cc6f948c47d7936792d))
* **github:** enable the bot dashboard on contributors docs ([#149](https://github.com/OpenHomeFoundation/bots/issues/149)) ([f06f1a0](https://github.com/OpenHomeFoundation/bots/commit/f06f1a02cb3430fcf3db4dfe368bbd43eee8d687))
* **github:** enable the bot dashboard on home-assistant/brands ([#148](https://github.com/OpenHomeFoundation/bots/issues/148)) ([b8f0413](https://github.com/OpenHomeFoundation/bots/commit/b8f0413233a58bb202b86bcc6c401c697046e758))
* **github:** hold PRs until their linked siblings are approved ([#142](https://github.com/OpenHomeFoundation/bots/issues/142)) ([c69096a](https://github.com/OpenHomeFoundation/bots/commit/c69096a2c48b9b2853c9c21d111cbd837c137314))
* **github:** pair docs and brands PRs with the code they follow ([#147](https://github.com/OpenHomeFoundation/bots/issues/147)) ([9ed1a82](https://github.com/OpenHomeFoundation/bots/commit/9ed1a82f532eec7b62a9f5b01cc652ec1f9da947))
* **github:** pair PRs that list each other as belonging together ([#137](https://github.com/OpenHomeFoundation/bots/issues/137)) ([dc1166c](https://github.com/OpenHomeFoundation/bots/commit/dc1166c88c695a48107651da840c868bd4b0e4c6))
* **github:** re-enable the bot dashboard on contributors docs ([#155](https://github.com/OpenHomeFoundation/bots/issues/155)) ([62b6f96](https://github.com/OpenHomeFoundation/bots/commit/62b6f964daa659e1855a7b859ffcea4f9fcdb512))


### 🐛 Bug fixes

* **core:** classify all top-level core paths in parse-path ([#140](https://github.com/OpenHomeFoundation/bots/issues/140)) ([50c5cbd](https://github.com/OpenHomeFoundation/bots/commit/50c5cbd82b96b344b5c290061e33ccc217509e2d))
* **core:** forbid integration brand folders in every PR ([#141](https://github.com/OpenHomeFoundation/bots/issues/141)) ([9a31389](https://github.com/OpenHomeFoundation/bots/commit/9a31389818f7d740981439df45fc8715881807cb))
* **github:** check org membership via the API in merge-target ([#144](https://github.com/OpenHomeFoundation/bots/issues/144)) ([3bc592e](https://github.com/OpenHomeFoundation/bots/commit/3bc592ecff916552854d72b1673de86544fe0582))
* **github:** list checks waiting on others in their own table ([#157](https://github.com/OpenHomeFoundation/bots/issues/157)) ([f1cc552](https://github.com/OpenHomeFoundation/bots/commit/f1cc552b7aaf336daef6aa9bf14b0e48200626c4))
* **github:** only assign code owners GitHub accepts ([#138](https://github.com/OpenHomeFoundation/bots/issues/138)) ([4c9737b](https://github.com/OpenHomeFoundation/bots/commit/4c9737b106ad03d5e13ee16b4f190901db96aabb))
* **github:** skip locked items, re-evaluate PRs on unlock ([#135](https://github.com/OpenHomeFoundation/bots/issues/135)) ([8b37f73](https://github.com/OpenHomeFoundation/bots/commit/8b37f73a5b89b424489d14a81f9338cb30cb8135))
* **github:** treat removing an absent label as done ([#145](https://github.com/OpenHomeFoundation/bots/issues/145)) ([9738aa8](https://github.com/OpenHomeFoundation/bots/commit/9738aa86857db7e2cbe3461780f3bc66588df530))


### 🚀 Enhancements

* **github:** remove the intents manifest ([#146](https://github.com/OpenHomeFoundation/bots/issues/146)) ([860ea15](https://github.com/OpenHomeFoundation/bots/commit/860ea157b65ec7de8b13e59f726c7b601ebd006e))

## [0.6.0](https://github.com/OpenHomeFoundation/bots/compare/v0.5.0...v0.6.0) (2026-11-11)


### ✨ New features

* **github:** link the item from every log line ([#125](https://github.com/OpenHomeFoundation/bots/issues/125)) ([589118f](https://github.com/OpenHomeFoundation/bots/commit/589118fc87402ae687e13ba959022428812901ac))
* **github:** tag the API-call counter with method and route ([#124](https://github.com/OpenHomeFoundation/bots/issues/124)) ([6dfc0b6](https://github.com/OpenHomeFoundation/bots/commit/6dfc0b6569e2fdae933f2294feeeb2634ba5f935))


### 🐛 Bug fixes

* **core:** only label integrations that already exist on dev ([#132](https://github.com/OpenHomeFoundation/bots/issues/132)) ([bebc1cc](https://github.com/OpenHomeFoundation/bots/commit/bebc1ccab83c0eef332eabff8664987444a7e83c))
* **core:** require owner approval for every platinum integration ([#134](https://github.com/OpenHomeFoundation/bots/issues/134)) ([4a55349](https://github.com/OpenHomeFoundation/bots/commit/4a55349465f28c9dbd05e3e662ebc3aff68d1f5f))
* **github:** only fetch manifests for valid integration domains ([#127](https://github.com/OpenHomeFoundation/bots/issues/127)) ([5160f04](https://github.com/OpenHomeFoundation/bots/commit/5160f04f6ac94dd9ffe88fe03beea3ae7be3dc77))
* **github:** order integrations in the code-owner mention ([#122](https://github.com/OpenHomeFoundation/bots/issues/122)) ([d5b5024](https://github.com/OpenHomeFoundation/bots/commit/d5b5024f9094dd4d587f89c2d0d49b258b7a9b55))
* **github:** rate-limit the update command for non-members ([#133](https://github.com/OpenHomeFoundation/bots/issues/133)) ([6cb364c](https://github.com/OpenHomeFoundation/bots/commit/6cb364c69a70bf55367488331dd2839d2bc78f67))
* **github:** rewrite old mention comments on the next dispatch ([#120](https://github.com/OpenHomeFoundation/bots/issues/120)) ([574516c](https://github.com/OpenHomeFoundation/bots/commit/574516c5f868becb96c5b8af00c54fd14ee24234))
* keep user text in bot comments from mentioning anyone ([#126](https://github.com/OpenHomeFoundation/bots/issues/126)) ([c7bbede](https://github.com/OpenHomeFoundation/bots/commit/c7bbedea2ed5fad7813f0173bf5f58d7349c435a))


### 🧰 Maintenance

* grant artifact-metadata write to the release job ([#128](https://github.com/OpenHomeFoundation/bots/issues/128)) ([0aaaa10](https://github.com/OpenHomeFoundation/bots/commit/0aaaa102f9e87ffd03f5d1062aa730831c1bd8c6))
* run release-please as the OHF Release Bot app ([#123](https://github.com/OpenHomeFoundation/bots/issues/123)) ([a3282a1](https://github.com/OpenHomeFoundation/bots/commit/a3282a1952f20c22472d1be63227a4d16f1a075b))

## [0.5.0](https://github.com/OpenHomeFoundation/bots/compare/v0.4.1...v0.5.0) (2026-11-10)


### ✨ New features

* **core:** fail PRs that commit forbidden files ([#117](https://github.com/OpenHomeFoundation/bots/issues/117)) ([a75cb87](https://github.com/OpenHomeFoundation/bots/commit/a75cb87966fabdd81a6d1664bd94e66d88956f3a))
* **github:** edit the mention comment when integrations change ([#119](https://github.com/OpenHomeFoundation/bots/issues/119)) ([f5b5500](https://github.com/OpenHomeFoundation/bots/commit/f5b5500e910d8c5dd7db36908375c3bed97509ac))
* **github:** fail new-integration PRs that define async_migrate_entry ([#102](https://github.com/OpenHomeFoundation/bots/issues/102)) ([7276c42](https://github.com/OpenHomeFoundation/bots/commit/7276c429b023d7abda90c5ffe4c0c6269b0755b3))


### 🐛 Bug fixes

* **core:** count repo tooling in small-pr and has-tests ([#114](https://github.com/OpenHomeFoundation/bots/issues/114)) ([3f1861a](https://github.com/OpenHomeFoundation/bots/commit/3f1861a20e083c3c2f6171a0d2f6fc26661c38a2))

## [0.4.1](https://github.com/OpenHomeFoundation/bots/compare/v0.4.0...v0.4.1) (2026-11-10)


### 🐛 Bug fixes

* **github:** serialize dispatches per item ([#110](https://github.com/OpenHomeFoundation/bots/issues/110)) ([e9e4435](https://github.com/OpenHomeFoundation/bots/commit/e9e4435e4b08ba917257d54b91e084fa4436828d))

## [0.4.0](https://github.com/OpenHomeFoundation/bots/compare/v0.3.1...v0.4.0) (2026-11-09)


### ✨ New features

* **core:** fail PRs that add more than one new platform ([#48](https://github.com/OpenHomeFoundation/bots/issues/48)) ([cb0848c](https://github.com/OpenHomeFoundation/bots/commit/cb0848cd71f64870383efafee7d1d325150262d0))
* **github:** fail new-integration PRs that include diagnostics ([#47](https://github.com/OpenHomeFoundation/bots/issues/47)) ([706f6cf](https://github.com/OpenHomeFoundation/bots/commit/706f6cf538d7b12f69186a3f1f00b8f703bf94cb))


### 🐛 Bug fixes

* **discord:** point /info links at the OpenHomeFoundation/bots repository ([#46](https://github.com/OpenHomeFoundation/bots/issues/46)) ([fd70747](https://github.com/OpenHomeFoundation/bots/commit/fd707472d32653b3ed67037a600c1bc5e605eeee))
* **discord:** stop serving the ESPHome guild ([#45](https://github.com/OpenHomeFoundation/bots/issues/45)) ([ace5356](https://github.com/OpenHomeFoundation/bots/commit/ace5356452a259c66ffe01913bd2377f8f4c408f))
* **github:** ignore the stale bot's stale-label changes ([#109](https://github.com/OpenHomeFoundation/bots/issues/109)) ([b9d6486](https://github.com/OpenHomeFoundation/bots/commit/b9d648689ce3ae8b2323059768233d4fbe3876a0))


### 🧰 Maintenance

* **deps:** update all deps, move to openapi-webhooks-types ([#107](https://github.com/OpenHomeFoundation/bots/issues/107)) ([1921822](https://github.com/OpenHomeFoundation/bots/commit/1921822244fedc510b8c2c89f2211b0c382f288d))

## [0.3.1](https://github.com/OpenHomeFoundation/bots/compare/v0.3.0...v0.3.1) (2026-11-06)


### 🧰 Maintenance

* align the release workflows with web-api ([#41](https://github.com/OpenHomeFoundation/bots/issues/41)) ([5cfa86d](https://github.com/OpenHomeFoundation/bots/commit/5cfa86d423ef3b991f979bf11c62149e8cc15bc1))

## [0.3.0](https://github.com/OpenHomeFoundation/bots/compare/v0.2.0...v0.3.0) (2026-11-06)


### ⚠ BREAKING CHANGES

* **cla:** move CLA storage from DynamoDB to Postgres ([#17](https://github.com/OpenHomeFoundation/bots/issues/17))

### ✨ New features

* **cla:** move CLA storage from DynamoDB to Postgres ([#17](https://github.com/OpenHomeFoundation/bots/issues/17)) ([2380868](https://github.com/OpenHomeFoundation/bots/commit/23808683ba55710a985483ba3615e9ab468fd7f8))
* **health:** adopt the standard heartbeat and version endpoints ([#16](https://github.com/OpenHomeFoundation/bots/issues/16)) ([339b3a7](https://github.com/OpenHomeFoundation/bots/commit/339b3a7a115d66afd900e455945829e7bb3b70d6))


### 🐛 Bug fixes

* **cla:** allow the home-assistant.io sign form through CORS ([#24](https://github.com/OpenHomeFoundation/bots/issues/24)) ([129474c](https://github.com/OpenHomeFoundation/bots/commit/129474ca2cdcdc76954c4f65eefbc473af46459d))
* **core:** skip change-type and integration checks on release PRs ([#33](https://github.com/OpenHomeFoundation/bots/issues/33)) ([6e50a16](https://github.com/OpenHomeFoundation/bots/commit/6e50a16e758e073b26af975dd3b674fb6655e46a))
* **github:** derive item integrations in one helper per repo ([#35](https://github.com/OpenHomeFoundation/bots/issues/35)) ([48e24b0](https://github.com/OpenHomeFoundation/bots/commit/48e24b0b3b2b1ffbf2926d09faf2aaea58da3c43))
* **github:** evaluate every rule on first contact with a PR ([#30](https://github.com/OpenHomeFoundation/bots/issues/30)) ([ba35b58](https://github.com/OpenHomeFoundation/bots/commit/ba35b58362c3949d9356b516b275255d5d9fad43))
* **github:** make the command parser regex linear ([#26](https://github.com/OpenHomeFoundation/bots/issues/26)) ([f49b15e](https://github.com/OpenHomeFoundation/bots/commit/f49b15eb44689fc42f5a8fded25eacc8c532ef48))
* **github:** only trust status and marker comments the bot wrote ([#22](https://github.com/OpenHomeFoundation/bots/issues/22)) ([d5ca524](https://github.com/OpenHomeFoundation/bots/commit/d5ca5241a445088c118f20c8a0e5381494d2e8b0))
* **github:** report blocking labels as pending instead of failing ([#32](https://github.com/OpenHomeFoundation/bots/issues/32)) ([ec5df25](https://github.com/OpenHomeFoundation/bots/commit/ec5df25a46814a88a63815dda5603abe38da3fe9))
* **github:** retry commit statuses rejected after a fork push ([#31](https://github.com/OpenHomeFoundation/bots/issues/31)) ([463a481](https://github.com/OpenHomeFoundation/bots/commit/463a4813897602085764f4d70cf3d77e69aae734))
* **github:** run org-wide rules on repos without a manifest ([#25](https://github.com/OpenHomeFoundation/bots/issues/25)) ([d230c1d](https://github.com/OpenHomeFoundation/bots/commit/d230c1d7eecb43d57f67e52fa33792c48442b827))
* **github:** run repeated commands once per comment ([#23](https://github.com/OpenHomeFoundation/bots/issues/23)) ([e4ad429](https://github.com/OpenHomeFoundation/bots/commit/e4ad429fcb14e9a4037b8dd92934644255ea5bee))
* **github:** stop overwriting the bot's legacy commit statuses ([#28](https://github.com/OpenHomeFoundation/bots/issues/28)) ([5423512](https://github.com/OpenHomeFoundation/bots/commit/5423512ba7776f41f0cdb7497a117cac82c84129))
* let only members waive code-owner, blocking and CLA checks ([#27](https://github.com/OpenHomeFoundation/bots/issues/27)) ([81196c4](https://github.com/OpenHomeFoundation/bots/commit/81196c49788209b16cfadc5e66cc273ee30d2554))


### 🚀 Enhancements

* **github:** remove the Hacktoberfest rule ([#34](https://github.com/OpenHomeFoundation/bots/issues/34)) ([34390ac](https://github.com/OpenHomeFoundation/bots/commit/34390ac163a617e41fb61c7a6e62a6589d3c1b9f))
* inject the rule and guild registries via DI tokens ([#19](https://github.com/OpenHomeFoundation/bots/issues/19)) ([000ad08](https://github.com/OpenHomeFoundation/bots/commit/000ad086ca8fae4c23a40a541f9b2a26cb6abcb0))


### 📚 Documentation

* update readme ([#18](https://github.com/OpenHomeFoundation/bots/issues/18)) ([3a63b1f](https://github.com/OpenHomeFoundation/bots/commit/3a63b1fef3329543a1067d158fb6af2c3e90b000))


### 🧰 Maintenance

* remove tracked .envrc ([#20](https://github.com/OpenHomeFoundation/bots/issues/20)) ([aaf838c](https://github.com/OpenHomeFoundation/bots/commit/aaf838c473b15fc5b796c752a4cbfa4737cff5e7))
* sync fixture bodies with the upstream PR template ([#21](https://github.com/OpenHomeFoundation/bots/issues/21)) ([1bb7a38](https://github.com/OpenHomeFoundation/bots/commit/1bb7a38f4061d93e76d0747a3735e0116a7d6f6c))

## [0.2.0](https://github.com/OpenHomeFoundation/bots/compare/v0.1.0...v0.2.0) (2026-08-31)


### ⚠ BREAKING CHANGES

* switch comment commands to `@home-assistant <command>` ([#10](https://github.com/OpenHomeFoundation/bots/issues/10))
* remove the review-comments rule ([#7](https://github.com/OpenHomeFoundation/bots/issues/7))

### ✨ New features

* add production logging with context ([#14](https://github.com/OpenHomeFoundation/bots/issues/14)) ([5281b90](https://github.com/OpenHomeFoundation/bots/commit/5281b90fd1c5933a99f68e889c176a709f16a666))
* **github:** enable octokit throttling and retry plugins ([#5](https://github.com/OpenHomeFoundation/bots/issues/5)) ([0a77963](https://github.com/OpenHomeFoundation/bots/commit/0a779636b04e80bdda67de5b7c95b29fa7d49b9b))
* **github:** gate the PR dashboard per repo and add a legacy CLA mode ([bb67a00](https://github.com/OpenHomeFoundation/bots/commit/bb67a002bd53023dc14a68a879423ea2819a7e92))
* **github:** resolve dashboard greeting names per org instead of per repo ([#8](https://github.com/OpenHomeFoundation/bots/issues/8)) ([1631bb2](https://github.com/OpenHomeFoundation/bots/commit/1631bb285a8e636786c9f7f0e69b958198cc2155))
* **github:** scope esphome and intents to legacy parity ([#13](https://github.com/OpenHomeFoundation/bots/issues/13)) ([26d6ca6](https://github.com/OpenHomeFoundation/bots/commit/26d6ca64a3ca8a20279c7b9e5d4591347759577e))
* remove the review-comments rule ([#7](https://github.com/OpenHomeFoundation/bots/issues/7)) ([101d8de](https://github.com/OpenHomeFoundation/bots/commit/101d8de3889476139d59e60fcf08ec015707f9e3))
* switch comment commands to `[@home-assistant](https://github.com/home-assistant) <command>` ([#10](https://github.com/OpenHomeFoundation/bots/issues/10)) ([bda2af0](https://github.com/OpenHomeFoundation/bots/commit/bda2af05b6d18687ad9717eb5d2f9f6df113a687))


### 🐛 Bug fixes

* **cla:** re-evaluate the PR after signing instead of a label round-trip ([#9](https://github.com/OpenHomeFoundation/bots/issues/9)) ([72c0138](https://github.com/OpenHomeFoundation/bots/commit/72c0138ce7c3ce3e43abf1acb4dc6e757b079567))
* **github:** recognize the legacy bot's code-owner mention comments ([#6](https://github.com/OpenHomeFoundation/bots/issues/6)) ([172ce30](https://github.com/OpenHomeFoundation/bots/commit/172ce30452408c72bcdb1e32bc980c77d9884276))


### 📚 Documentation

* reference mise tasks instead of just in the PR checklist ([dc1b2c8](https://github.com/OpenHomeFoundation/bots/commit/dc1b2c8f9a837c02dc8d6b6a10281f2d24886d2d))


### 🧰 Maintenance

* sync fixture bodies with the upstream PR template ([#4](https://github.com/OpenHomeFoundation/bots/issues/4)) ([7216114](https://github.com/OpenHomeFoundation/bots/commit/72161145dc5f64f78a092d6d3640c0bfd4792507))
* use a conventional commit and the PR template in the sync-templates PR ([147957b](https://github.com/OpenHomeFoundation/bots/commit/147957bf6823cd2a95427eddcbba4c4023e1c45b))

## 0.1.0 (2026-08-26)


### ✨ New features

* initial implementation ([ddc4ebe](https://github.com/OpenHomeFoundation/bots/commit/ddc4ebe87b725549ec2fbf807b01a21a32cbb633))


### 🐛 Bug fixes

* **docker:** skip lifecycle scripts in prod install ([e9597d9](https://github.com/OpenHomeFoundation/bots/commit/e9597d9cbc02eabf4399f817fbd875302daaa6bc))
* reject command usage errors at info level, guard test logs ([0bfa9a4](https://github.com/OpenHomeFoundation/bots/commit/0bfa9a43fa923317ec714a0851c33e4171ff08e7))
* route octokit logging through pino, drop request lines ([f6905e6](https://github.com/OpenHomeFoundation/bots/commit/f6905e6981f9546126d9e55518fec7e3d161e72b))
* use 0.1.0 as initial release version ([7b17f82](https://github.com/OpenHomeFoundation/bots/commit/7b17f826eb0acaef88b5314592e7a4514c755cca))


### 🧰 Maintenance

* await async rejection assertion ([1fc4c4e](https://github.com/OpenHomeFoundation/bots/commit/1fc4c4ebb947e9fbe532a750c4e10e0f95174ca0))
* bump pnpm pin to 11.24.0 ([b1dc2a6](https://github.com/OpenHomeFoundation/bots/commit/b1dc2a66d9776686f23aa306267c073359522b59))
