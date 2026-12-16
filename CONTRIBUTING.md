# Working on Breakwater

Use a short-lived branch and a pull request. Install Gitleaks and enable the staged-file scan with `git config core.hooksPath .githooks`. Run `npm ci`, `cargo fmt --check` and `npm test`. Include test results and a screenshot for visual changes. Call out changes to dependencies.

Include a line starting with **AI model:** in the PR description. Name any models that contributed or write **none**. Agent-written changes need human review before merging. Keep the game self-contained and use only original code and media.
