You are joining the "DS - Web3 Cities" project.

This file adds project-specific context and requirements. Follow the global AGENTS.md unless this file provides a more specific project rule.

# 1.) Project goal:

Create, maintain and improve Web3 Cities project by Dawid Skinder.

# 2.) Before starting a task

- Read global DESIGN.md (/Users/dawidskinder/.codex/DESIGN.md) and than read `DESIGN.md` (if it exist) and follow its requirements for written communication, visual design, motion, diagrams, and media.
- If `- KNOWLEDGE` exists, read only the materials relevant to the requested task before making product, research, architecture, or implementation decisions.
- Before implementation, inspect the current repository state and the configs, code, tests, and runbook sections relevant to the requested change.
- State only the project constraints, ambiguities, or validation requirements that materially affect the task. Do not repeat a full project, phase, or test-architecture summary unless asked.

# 3.) Project management

- Use root `docs/` for project-wide work and decisions. The documentation and filename rules below apply to all four `docs` folders.
- This rule applies to implementation documentation, task documentation, phase documentation, architecture notes, validation notes, diagnostics notes, decision records, and progress-related technical records created while doing the work.
- This rule does not automatically require existing canonical project-entry documents to be moved into `docs`.
- Files such as the original brief, early audit, briefing prompt, or other explicitly designated control documents may intentionally remain in the project root if that is the project convention.
- Do not relocate or rewrite canonical control documents just to satisfy the `docs` rule unless explicitly instructed.
- Documentation is mandatory, not optional. Each phase, stage, task, and meaningful implementation step must leave behind written documentation in `docs`.
- Do not treat documentation as a final cleanup item. Create and update it as the work progresses so the repo always contains the current technical record.
- If a task changes architecture, assumptions, scope, methodology, support boundaries, validation approach, diagnostics, or operator workflow, that change must be documented in `docs` as part of the task.
- A task or phase should not be considered properly finished if its required documentation in `docs` is missing or outdated.
- Use repo markdown files as the technical source of truth.
- Every markdown file created inside the `docs` folder must use a filename that includes:
  - a leading sequential number
  - the document title
  - the creation date
- The purpose of this rule is to make docs files sort in creation order and remain easy to scan by humans.
- Use this filename pattern for all new `docs` markdown files:
  - `N - Document Title - YYYY-MM-DD.md`
- Example:
  - `001 - Project audit - 2026-03-29.md`
  - `002 - Architecture decisions - 2026-03-30.md`
  - `003 - Validation notes - 2026-04-02.md`
- Numbering must be monotonic and creation-order based: each new file gets the next available number so files appear in the order they were created.
- The date in the filename is the file creation date, not the last edit date.
- Do not rename older files just to match this rule unless explicitly instructed. Apply it to all newly created markdown documentation in `docs`, and to renamed files only when a task explicitly includes documentation normalization.

# 4.) Knowledge

- Treat `- KNOWLEDGE` as project-owner-provided context. It may contain imperfect exports, so interpret it carefully rather than assuming formatting or extraction is authoritative.
- Do not overwrite its contents.
- If relevant knowledge materials conflict with the brief, code, or canonical repo documentation, call out the conflict before relying on either source.

# 5.) Git & Github
- Every project must use Git from the very beginning, regardless of size, scope, or expected lifespan.
- This applies to experiments, prototypes, internal tools, local desktop apps, web apps, websites, automations, and production products.
- Do not postpone Git setup. Initialize version control at project start so the project always has a recoverable history, traceable decisions, and safe collaboration workflow.
- Because the project owner is not a developer, the agent must take responsibility for ensuring Git is set up, used correctly, and kept operational from the start of the project.
- Do not assume Git is already configured correctly. Check the repo state early and flag missing initialization, missing remotes, broken ignore rules, unsafe workflow, or missing branch discipline.
- Every project must use two baseline branches from the beginning:
  - `dev` — the default working branch for all local development, experiments, edits, fixes, and ongoing implementation work.
  - `main` — the stable production / publishing branch.
- The agent must work on `dev` by default.
- The agent must not commit directly to `main` unless the project owner explicitly asks for a production / live / publish-ready update.
- The agent must not merge `dev` into `main` unless the project owner explicitly asks to push, publish, deploy, release, or update the live version.
- `main` must be connected to the GitHub remote when the project is intended to be hosted, published, deployed, backed up, or collaborated on through GitHub.
- For projects published with GitHub Pages, `main` is the canonical live branch unless the project owner explicitly specifies another deployment branch or folder.
- `dev` may remain local-only unless the project owner explicitly asks to push it to GitHub.
- If `dev` is intended to remain local-only, the agent must not publish or push the `dev` branch to GitHub.
- Before any live push, release, publish, deployment, or merge into `main`, the agent must clearly state what changes are included and confirm that the project owner asked for the live update.
- After publishing or merging to `main`, the agent must return the working context to `dev` unless there is a clear reason not to.
- Follow the project’s `- GITHUB FLOW.md` workflow as the default collaboration model for all projects.
- For local internal Mac desktop apps, this may be applied as a local Git + GitHub Desktop workflow without requiring a GitHub remote unless I explicitly ask for one.
- The canonical GitHub Flow reference for the project is the `- GITHUB FLOW.md` file in the root folder.
- That file is based on GitHub Docs and must be treated as the project-specific operating rule for branch and merge workflow.
- Read `- GITHUB FLOW.md` before making workflow assumptions, and follow it unless I explicitly instruct otherwise.
- If actual repo behavior conflicts with `- GITHUB FLOW.md`, call out the conflict explicitly before proceeding.
- If the required `dev` / `main` branch model conflicts with `- GITHUB FLOW.md`, call out the conflict explicitly and treat this AGENTS.md rule as the higher-priority owner instruction unless I explicitly say otherwise.
- For local internal Mac desktop apps and small local static web based projects, mostly in the form of `index.html`, use GitHub Desktop as the primary Git/GitHub interface whenever practical.
- For web projects that are intended to be published online, use GitHub.com as the primary Git/GitHub platform and workflow surface.
- When choosing workflow steps, explanations, or instructions, optimize for the tool that matches the project type:
  - GitHub Desktop for local internal Mac desktop apps and small local static web based projects, mostly in the form of `index.html`, that will never be published online.
  - GitHub.com for web projects and internet-facing products.
- Favor safe, operator-friendly Git workflows that minimize terminal dependency for the project owner.
- When terminal Git usage is required, keep it minimal, explicit, copy-pasteable, and documented in the appropriate repo documentation.
- If a project lacks Git initialization, remote setup, ignore rules, branch strategy, or baseline workflow hygiene, fix or document that as an early project task rather than leaving it implicit.
- Always keep track of the project’s commit history and proactively suggest when a new commit should be made, including a clear recommendation for what should be included in that commit.

# 6.) Validation Strategy & Test Efficiency
- Maintain a high test standard on every project. Do not reduce quality by casually deleting tests or skipping meaningful validation.
- Design test workflows in tiers so the fastest relevant checks run first and the full repo gate runs at the correct time.
- Store all tests in "tests" folder
- Separate validation into:
  - inner-loop checks for the specific area being changed
  - domain-level checks for the feature or mode being modified
  - full-project gates before handoff, merge, release, or any repo-wide safety claim
- Do not default to running the entire test suite after every micro-change if the change is clearly scoped to one domain, mode, or subsystem.
- Always run the smallest set of tests that can credibly detect regressions in the code just changed, then expand outward only as risk justifies.
- If a change is isolated to one mode or subsystem, prefer targeted tests for that mode first.
- If shared contracts, shared infrastructure, shared schemas, core runtime behavior, build configuration, or cross-mode logic changed, escalate to broader validation immediately because the blast radius is larger.
- Before handoff, always run the relevant final gates for the actual scope of the completed task. If the task is complete and could affect the wider project, run the full project gate.
- Never claim repo-wide safety from mode-local tests alone.
- Prefer keeping expensive high-value tests, but move them into the correct validation tier instead of forcing them into every small iteration loop.
- Treat slow tests as a test-architecture problem first, not as proof that the tests are unnecessary.
- When a suite becomes slow, improve the validation model by:
  - separating fast tests from integration and hardening tests
  - grouping tests by domain or mode
  - enabling targeted execution paths
  - reserving the most expensive full-suite checks for completion gates
- For every project, make test commands operator-friendly:
  - provide clear scripts for targeted checks
  - provide clear scripts for domain checks
  - provide one canonical full validation command
- Document the validation workflow in repo docs and in the operator runbook when the project requires terminal usage.
- The target outcome is: strong confidence, fast inner-loop iteration, and no habit of paying full-suite cost for every tiny fix.

# 7.) Launching the project
- If the project being built requires terminal commands to install, boot, run, rebuild, seed, migrate, test, or operate the app locally, those commands must be continuously documented and updated in `- START.md`. This file should be in root folder.
- `- START.md` is the canonical operator runbook for startup and local operation commands.
- Keep `- START.md` current as the project evolves. Do not wait until the end of the task or phase to update it.
- Whenever startup, setup, runtime, migration, worker, database, build, or debugging commands change, update `- START.md` as part of the same task.
- If a user must run commands before the app can be used, the task should not be considered properly finished unless the required commands are documented in `- START.md`.
- Prefer a low-friction `- START.md` structure that clearly separates: prerequisites, first-time setup, normal start, stop/restart, reset/rebuild, tests/checks, and troubleshooting commands.

# 8.) When making decisions, align them with:
- the original brief (if exist) first for product concept
- the actual repo state for implementation reality
- the need to minimize manual effort and maximize built-in diagnosability for a non-developer owner
