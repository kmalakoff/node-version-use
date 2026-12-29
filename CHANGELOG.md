# Changelog

## [2.7.1] - 2026-12-29

### Fixed

- Importing the ES module build from node -e, node -p or a script piped to Node no longer resolves files and dependencies from the current directory (or crashes); it now behaves as it does from a script file.

## [2.7.0] - 2026-12-29

### Changed

- The default range is now `major,lts`: the newest release of every long-term line. Today that is the same list as before (0.8, 0.10, 0.12, then 4 through 26), and it includes Node 27 and later as Node adds them. An explicit `--range` is unchanged.

## [2.6.2] - 2026-11-18

### Fixed

- `nvu setup` writes `~/.nvu/bin/nvu.json` under a temporary name and renames it into place, so an interrupted setup no longer leaves a partly written marker.
- The shims staged during setup get unique temporary names, so two setups running at once no longer write to the same staging file.
- A staging file left in `~/.nvu/bin` by an interrupted setup is no longer overwritten with a copy of the `nvu` binary when the shims are refreshed.
- `nvu setup` no longer fails when the running Node's architecture differs from the one npm installed under (for example a 32-bit Node 0.8 to 0.12 on 64-bit Windows): it uses the binary package for the machine's architecture when the running Node's has none, and the error names both packages when neither is installed.

### Changed

- `temp-suffix` and `cpu-arch` are dependencies.
