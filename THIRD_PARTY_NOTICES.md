# KubeVerse notices

The original city illustrations and procedural island geometry are in `src/render`. The K metro mark is original work in `src/brand` and `public/brand` (see [docs/BRAND.md](docs/BRAND.md)). Interface icons come from lucide-react.

Fonts: Unbounded, Figtree and JetBrains Mono, all under the SIL Open Font License 1.1, are bundled from the Fontsource packages. The exported wordmark is Unbounded 700 converted to outlines, which the OFL permits for logos (the outlines are not a font). The repository license is in [LICENSE](LICENSE).

The production build writes the bundled dependency names, versions and upstream license text to `dist/THIRD_PARTY_LICENSES.md`. This file is served alongside the app at `/kubeverse/THIRD_PARTY_LICENSES.md`. Development-only packages retain their license files in the installation. Mission references are listed in each content file.
