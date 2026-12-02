# SignPath Foundation code signing

The Windows installer is code-signed through the **SignPath Foundation** free open-source program.
Certificates are issued in SignPath Foundation's name; SignPath verifies that the binary is built
from this repository (via its GitHub connector, which is why the GitHub mirror exists).

- Application: submitted 2026-12-02 for project **Aonsoku** (bratzify fork), MIT licensed.
- Upstream project: https://github.com/victoralvesf/aonsoku
- This repository (canonical): https://gitgud.bratzmeister.wtf/bratzmeister/aonsoku
- GitHub mirror (used for the SignPath trusted build): https://github.com/Bratzmeister/aonsoku

## Once the application is approved

1. Accept the SignPath organization invitation for `bratzmeister@proton.me`.
2. In SignPath, create/confirm:
   - project slug (suggested: `aonsoku`)
   - signing policy (suggested: `release-signing`, type *Open Source Code Signing*)
   - artifact configuration: upload `signpath/artifact-configuration.xml`, slug `windows-installer`
   - add the predefined **GitHub.com** trusted build system to the organization and link it to the
     project; install the SignPath GitHub App on `Bratzmeister/aonsoku`.
3. Generate an API token for a CI user with submitter permission on `release-signing`.
4. In the GitHub mirror repository settings:
   - secret `SIGNPATH_API_TOKEN`
   - variables `SIGNPATH_ORGANIZATION_ID`, `SIGNPATH_PROJECT_SLUG`,
     `SIGNPATH_SIGNING_POLICY_SLUG`, `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG`
5. Run the **Windows signed build** workflow (`workflow_dispatch`) or push a `v*` tag. It builds the
   NSIS installer in the wine container, uploads it as a workflow artifact, submits it to SignPath,
   downloads the signed installer, refreshes `latest.yml` (new sha512/size, blockmap dropped) and
   attaches both to the GitHub release.

Until the signing step is configured (`SIGNPATH_PROJECT_SLUG` unset), the workflow still builds and
uploads the unsigned installer so the rest of the pipeline stays testable.

## Local fallback (no GitHub Actions)

`scripts/signpath-sign.sh` signs a built installer through the SignPath REST API from bratzstation.
It needs the same token plus organization/project/policy slugs in
`/home/terry/signpath.env` (mode 600), then:

```
sudo /home/terry/aonsoku/scripts/signpath-sign.sh dist/Aonsoku-v0.15.1-win-x64.exe
```

It replaces the installer, refreshes `dist/latest.yml` and drops the now-invalid `.exe.blockmap`.
