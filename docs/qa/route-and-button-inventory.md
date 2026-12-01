# Routes and unique control inventory

Updated 2 December 2026 (Asia/Karachi).

**872 unique controls: 457 tested, 457 PASS, 0 FAIL, 1 BLOCKED, 414 NOT TESTED.** Initial unique PASS was 165; the increase is 292. The initial 2,243 rendered instances and 169 exercised instances deduplicate to 763 unique controls and 165 unique PASS; excluding 18 Next.js development-tool controls gives a 745-control application baseline. Newly discovered modal/actions expand the denominator. Eighteen development-tool controls are retained as EXCLUDED in the ledger and excluded from all application coverage totals. Shared controls and repeated entity rows are deduplicated within each role; roles remain distinct permission contexts. Option selections, repeated refreshes and test assertions are not added as extra controls. [qa2-control-ledger](evidence/qa2-control-ledger.json).

Rendered DOM presence is never PASS. Every current PASS has actual action evidence; input-only checks prove editing, not a successful save. Failed harness locators and Windows evidence-file contention were repaired/retested and are retained in the evidence history rather than counted as application defects. The mistaken nonexistent /admin/audit helper route exercised no controls and added no PASS; the corrected filter runner rejects page HTTP errors.

## Exact unique inventory

| Unique ID | Role | Scope | Element/action | Status | Latest evidence |
| --- | --- | --- | --- | --- | --- |
| 42a482a09598e5d2 | SUPER_ADMIN | @staff-navigation | a InterviewOS home | PASS | Navigation reaches /admin |
| fea0b702657c72ae | SUPER_ADMIN | @staff-navigation | a Dashboard | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 3f84e80e7519a594 | SUPER_ADMIN | @staff-navigation | a Candidates | PASS | Navigation reaches /admin/candidates |
| 803a75e61b5d6a1b | SUPER_ADMIN | @staff-navigation | a Interviews | PASS | Navigation reaches /admin/interviews |
| 6fb878663cff17b3 | SUPER_ADMIN | @staff-navigation | a Recruitment Pipeline | PASS | Navigation reaches /admin/pipeline |
| 70a4b69df754cc08 | SUPER_ADMIN | @staff-navigation | a AI Assessments | PASS | Navigation reaches /admin/assessments |
| 3781e6ec3b942384 | SUPER_ADMIN | @staff-navigation | a Analytics & Reports | PASS | Navigation reaches /admin/analytics |
| 8fb18bd845b9d3a6 | SUPER_ADMIN | @staff-navigation | a Interview Setup | PASS | Navigation reaches /admin/interview-setup |
| a04e402e1bbf70db | SUPER_ADMIN | @staff-navigation | a Voice & Speech Settings | PASS | Navigation reaches /admin/interview-setup/voice-settings |
| 67ba5003dcc29eae | SUPER_ADMIN | @staff-navigation | a Settings | PASS | Navigation reaches /admin/settings |
| cd584732af589d8c | SUPER_ADMIN | @staff-navigation | a API Usage | PASS | Navigation reaches /admin/api-usage |
| 5003b3116bbe7f28 | SUPER_ADMIN | @staff-navigation | a Rubric Configuration | PASS | Navigation reaches /admin/assessments/rubrics |
| e05d68800cb7e2e2 | SUPER_ADMIN | @staff-navigation | a HR Accounts | PASS | Navigation reaches /admin/settings/accounts |
| 8c49e3cfa753d4c1 | SUPER_ADMIN | @staff-navigation | a HR Team | PASS | Navigation reaches /admin/team |
| 2b33579163ae8c86 | SUPER_ADMIN | @staff-navigation | a Account Security | PASS | Navigation reaches /admin/settings/security |
| 72942c1d140001fd | SUPER_ADMIN | @staff-navigation | a Help | PASS | Navigation reaches /admin/help |
| 493adc8a0f56536b | SUPER_ADMIN | @shared-header | button Collapse sidebar | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 5dfa9c50ba77e166 | SUPER_ADMIN | @staff-navigation | a Workspace | NOT TESTED | Internal destination inventoried; destination route checked separately |
| ff3f13b07fe8cdc9 | SUPER_ADMIN | @shared-header | button Search candidates, interviews, and pages | PASS | Workspace search dialog opens |
| 948136af7b8e1ca1 | SUPER_ADMIN | @shared-header | button Change theme | PASS | Theme menu opens |
| f338dc43fcd1da3c | SUPER_ADMIN | @shared-header | button Notifications | PASS | Notification popover opens |
| 630812345197b95c | SUPER_ADMIN | @shared-header | button Account menu | PASS | Account menu opens |
| d45b590e287eb0dc | SUPER_ADMIN | /admin/analytics | button Date range | PASS | All 3 options selected, visible value verified, original restored |
| 2ca54b5ce465e919 | SUPER_ADMIN | /admin/api-usage | button Usage period | PASS | Opened 4 options, selected last and restored prior value; remaining options not individually executed |
| dc4a8fff59b848b8 | SUPER_ADMIN | /admin/api-usage | button Refresh | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e1322d724ff9a358 | SUPER_ADMIN | /admin/api-usage | button Daily chart metric | PASS | Opened 4 options, selected last and restored prior value; remaining options not individually executed |
| 1489cc177e9f011d | SUPER_ADMIN | /admin/api-usage | button Monthly chart metric | PASS | Opened 2 options, selected last and restored prior value; remaining options not individually executed |
| aa85639a64ba08c1 | SUPER_ADMIN | /admin/api-usage | input From date (UTC) | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 492a6a88f1fce7bb | SUPER_ADMIN | /admin/api-usage | input To date (UTC, inclusive) | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 466c6af06f63c7e9 | SUPER_ADMIN | /admin/api-usage | button History model | PASS | Opened 2 options, selected last and restored prior value; remaining options not individually executed |
| 483665047b775be1 | SUPER_ADMIN | /admin/api-usage | button History feature | PASS | Opened 1 options, selected last and restored prior value; remaining options not individually executed |
| e4c206b9f7773f5b | SUPER_ADMIN | /admin/api-usage | button History status | PASS | Opened 4 options, selected last and restored prior value; remaining options not individually executed |
| d798e457bfaaba1a | SUPER_ADMIN | /admin/api-usage | button Apply filters | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0d7b84bae2f19c64 | SUPER_ADMIN | /admin/api-usage | button Clear filters | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| c896cdb134a8e6cc | SUPER_ADMIN | /admin/api-usage | button Requests per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 3570c063bcba1535 | SUPER_ADMIN | /admin/api-usage | button Previous request page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| e36ce0f4dd65c91a | SUPER_ADMIN | /admin/api-usage | button Next request page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| ca384f0047ff01b5 | SUPER_ADMIN | /admin/assessments | button Archived Records | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| eb530593c6eac85c | SUPER_ADMIN | @staff-navigation | a Reference rubric management & AI usage | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6d283f8ecdb5fa6b | SUPER_ADMIN | /admin/assessments | a Open /admin/assessments/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 890f669183712f6e | SUPER_ADMIN | @staff-navigation | a assessments | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 41637c75bedc36f2 | SUPER_ADMIN | /admin/assessments/rubrics | button Prepare eight initial drafts | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8705321ecdf7b06c | SUPER_ADMIN | /admin/assessments/rubrics | button Approve all latest drafts | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 940e85ce966c21ac | SUPER_ADMIN | /admin/assessments/rubrics | select FE-001 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 2b61e447b9077e1c | SUPER_ADMIN | /admin/assessments/rubrics | button Generate fictional draft with LLM | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 599e707bd39a6847 | SUPER_ADMIN | /admin/assessments/rubrics | select FE-002 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| cb8325da69a5709b | SUPER_ADMIN | /admin/assessments/rubrics | select FE-003 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 47b9eeef7ad3c8b0 | SUPER_ADMIN | /admin/assessments/rubrics | select FE-004 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d4511034ee74a64b | SUPER_ADMIN | /admin/assessments/rubrics | select QA-001 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 082db3dbc1c5cb54 | SUPER_ADMIN | /admin/assessments/rubrics | select CSR-001 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 729db0d366e61650 | SUPER_ADMIN | /admin/assessments/rubrics | select CSR-002 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e948fe5faa3a8746 | SUPER_ADMIN | /admin/assessments/rubrics | select CSR-003 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a7c873458e91d114 | SUPER_ADMIN | /admin/assessments/rubrics | select CSR-004 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 9afc48db15d098c8 | SUPER_ADMIN | /admin/assessments/[id] | a Open /admin/interviews/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 586c1edf2f7a4ff1 | SUPER_ADMIN | /admin/assessments/[id] | button Retry AI Assessment | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 06ab351ea3aa11cb | SUPER_ADMIN | /admin/assessments/[id] | button Export PDF | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e91acc70562c047e | SUPER_ADMIN | /admin/assessments/[id] | select Report version | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 836233826664be9b | SUPER_ADMIN | /admin/assessments/[id] | textarea HR note or inaccurate finding | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0d0b279838405ca6 | SUPER_ADMIN | /admin/assessments/[id] | select Question to correct | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 1357abf4c6b59c55 | SUPER_ADMIN | /admin/assessments/[id] | select Corrected relevance | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| f538601f61709542 | SUPER_ADMIN | /admin/assessments/[id] | button Save note / correction | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 2f8d3e4dee280c0d | SUPER_ADMIN | /admin/assessments/[id] | button Mark reviewed | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 8b7a7703f4f442e7 | SUPER_ADMIN | /admin/assessments/[id] | button Request new report version | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| a646709e1c3b9b10 | SUPER_ADMIN | /admin/candidates | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| 11f3fc97b1435d12 | SUPER_ADMIN | /admin/candidates | button Add Candidate | PASS | Add Candidate opens creation form |
| 694bfdaff1bb1fcb | SUPER_ADMIN | /admin/candidates | input Search candidates | PASS | Input accepts and retains edited value |
| 3322c3db9e533dc3 | SUPER_ADMIN | /admin/candidates | button Applied role | PASS | All 3 options selected, visible value verified, original restored |
| f8ffbe27c0cff443 | SUPER_ADMIN | /admin/candidates | button Interview status | PASS | All 8 options selected, visible value verified, original restored |
| b5c5f07856f8c3b3 | SUPER_ADMIN | /admin/candidates | button Recruitment stage | PASS | All 19 options selected, visible value verified, original restored |
| d11da13a8f730a28 | SUPER_ADMIN | /admin/candidates | button Recruiter | PASS | All 30 options selected, visible value verified, original restored |
| c8697303d082af62 | SUPER_ADMIN | /admin/candidates | button Application date | PASS | All 4 options selected, visible value verified, original restored |
| 1241aef03404e7e4 | SUPER_ADMIN | /admin/candidates | button Sort by Applied | PASS | Sorting direction indicator updates |
| 2ee9937cbcf4962f | SUPER_ADMIN | /admin/candidates | button Sort by Last updated | PASS | Sorting direction indicator updates |
| 1b329d659b2cfd0d | SUPER_ADMIN | /admin/candidates | a Open /admin/candidates/[id] | PASS | Search returns exact persisted candidate and opens its profile |
| 6e0d7332e9df5145 | SUPER_ADMIN | /admin/candidates | button Delete User | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 3fbfa29697622cf0 | SUPER_ADMIN | /admin/candidates | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 1b1e311dafb43d79 | SUPER_ADMIN | /admin/candidates | button Previous page | PASS | Pagination returns to page one |
| 8621a109bacc9ae5 | SUPER_ADMIN | /admin/candidates | button Next page | PASS | Pagination advances page indicator |
| 43066b69c65f6dd4 | SUPER_ADMIN | @staff-navigation | a candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| fd01a832e5a85073 | SUPER_ADMIN | /admin/candidates/[id] | button View Interview | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 61f01cf762fedcef | SUPER_ADMIN | /admin/candidates/[id] | button Update Status | PASS | Recruitment status dialog opens |
| 9d9334c882cd6f66 | SUPER_ADMIN | /admin/candidates/[id] | button Overview | PASS | Click selected tab and exposed its panel |
| 44fe8b94b4080721 | SUPER_ADMIN | /admin/candidates/[id] | button Interview | PASS | Click selected tab and exposed its panel |
| f059c0dd557c27d7 | SUPER_ADMIN | /admin/candidates/[id] | button Assessment | PASS | Click selected tab and exposed its panel |
| a709f79c60818c19 | SUPER_ADMIN | /admin/candidates/[id] | button Activity | PASS | Click selected tab and exposed its panel |
| 1dbcb1e7c29946de | SUPER_ADMIN | /admin/candidates/[id] | button HR Notes3 | PASS | Click selected tab and exposed its panel |
| 1caf0718445bac8e | SUPER_ADMIN | /admin/candidates/[id] | button Assign recruiter | PASS | Recruiter assignment persisted to PostgreSQL |
| a78fe7ead43cd63f | SUPER_ADMIN | /admin/candidates/[id] | button Deactivate Portal Access | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d0d4ef4a0f3c16e6 | SUPER_ADMIN | /admin/candidates/[id] | button Permanently Delete User | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 250260af0ac3af25 | SUPER_ADMIN | /admin/help | a Contact support | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| b7f4e99abf6f4d30 | SUPER_ADMIN | @staff-navigation | a Review an interviewOpen Interviews → Review Required, watch the session, read the transcript, then shortlist or mark for | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 45ea09a23799e321 | SUPER_ADMIN | @staff-navigation | a Move candidatesDrag cards in the Recruitment Pipeline, or use the card menu to move with the keyboard. | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 271ceaa56e52b2b9 | SUPER_ADMIN | /admin/help | a Present the demoSettings → Demo Controls lets you reset data, simulate completions, and preview error states. | NOT TESTED | Internal destination inventoried; destination route checked separately |
| b2b21beefdcfa1ef | SUPER_ADMIN | /admin/help | button Does the AI make hiring decisions? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| f4a33bd43966a629 | SUPER_ADMIN | /admin/help | button Is video analysed for emotions or expressions? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 25afbde1c5e23de6 | SUPER_ADMIN | /admin/help | button Where is demo data stored? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 2f98d65ad45aca0a | SUPER_ADMIN | /admin/help | button Is the login secure? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| c8ba4308ada9da44 | SUPER_ADMIN | /admin/interview-setup | button Customer Sales Representative (Fresher) | PASS | Click selected tab and exposed its panel |
| f69139fd56f464e6 | SUPER_ADMIN | /admin/interview-setup | button Experienced FE Closer | PASS | Click selected tab and exposed its panel |
| d1646b7bdc5b2d2c | SUPER_ADMIN | /admin/interview-setup | button Disposable QA question set | PASS | Click selected tab and exposed its panel |
| 827985b2c61adba8 | SUPER_ADMIN | @staff-navigation | a interview setup | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 259f159978a7c026 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Reset to Approved Defaults | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8cce096396394465 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Save Settings | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 4c0671f4af9aa169 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Default Interviewer Voice | PASS | Opened 4 options, selected last and restored prior value; remaining options not individually executed |
| daeeff514f161b21 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Voice Language | PASS | Opened 5 options, selected last and restored prior value; remaining options not individually executed |
| 2eb8683190d7436a | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Voice Accent | PASS | Opened 5 options, selected last and restored prior value; remaining options not individually executed |
| 70e7c9e4bae1f060 | SUPER_ADMIN | /admin/interview-setup/voice-settings | input Speech Speed · 0.95× | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d03057b6e4cbe479 | SUPER_ADMIN | /admin/interview-setup/voice-settings | input Voice Pitch · 1.00 | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0b640be489940490 | SUPER_ADMIN | /admin/interview-setup/voice-settings | input Voice Volume · 100% | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 02947295c761b0bb | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Test Voice | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| cb31c2694f8e9fc9 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Recognition Language | PASS | Opened 6 options, selected last and restored prior value; remaining options not individually executed |
| 3e660513ffb529e0 | SUPER_ADMIN | /admin/interview-setup/voice-settings | input Endpointing Silence · 400 ms | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 421ab869d7b6e1f5 | SUPER_ADMIN | /admin/interview-setup/voice-settings | input Connection Timeout · 12000 ms | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 61f79e49396dfb74 | SUPER_ADMIN | /admin/interview-setup/voice-settings | input Connection Retry Attempts | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 83c569f3717fbc38 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Interim live transcription | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0b55d43c87c41eeb | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Deepgram smart formatting | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8a758cfc0b4040d5 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Noise suppression | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a33875f0c7654fc5 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Echo cancellation | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 80002a677bbf7b00 | SUPER_ADMIN | /admin/interview-setup/voice-settings | button Automatic gain control | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8f335643b65ca9a5 | SUPER_ADMIN | /admin/interviews | button Archived Records | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0c503b802ef5d6e2 | SUPER_ADMIN | /admin/interviews | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| 37e3650595d1fff4 | SUPER_ADMIN | /admin/interviews | button All Interviews | PASS | Tab selection exposes corresponding panel |
| 675b10900179cfbc | SUPER_ADMIN | /admin/interviews | button Pending | PASS | Tab selection exposes corresponding panel |
| 333b4b142adc9f94 | SUPER_ADMIN | /admin/interviews | button In Progress | PASS | Tab selection exposes corresponding panel |
| 6d39c3a0de9e8513 | SUPER_ADMIN | /admin/interviews | button Completed | PASS | Tab selection exposes corresponding panel |
| 14f81aa060d75175 | SUPER_ADMIN | /admin/interviews | button Review Required | PASS | Tab selection exposes corresponding panel |
| 36ccc6131e8c3992 | SUPER_ADMIN | /admin/interviews | input Search interviews | PASS | Input accepts and retains edited value |
| 8ba2c84c041aeab8 | SUPER_ADMIN | /admin/interviews | button Status | PASS | All 8 options selected, visible value verified, original restored |
| 043a49b2f365e0b7 | SUPER_ADMIN | /admin/interviews | button Role | PASS | All 3 options selected, visible value verified, original restored |
| ba46ebb9ce4463d2 | SUPER_ADMIN | /admin/interviews | button Issued | PASS | All 4 options selected, visible value verified, original restored |
| cee1e23ab27f2e9d | SUPER_ADMIN | /admin/interviews | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 92127e7f6b92990d | SUPER_ADMIN | /admin/interviews | button Previous page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| fe6a2314af515489 | SUPER_ADMIN | /admin/interviews | button Next page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 4b465b31ef26a0f3 | SUPER_ADMIN | @staff-navigation | a interviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 1ebbd7adca5d4cc4 | SUPER_ADMIN | /admin/interviews/[id] | a Open /admin/candidates/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6d3dee1221a7719e | SUPER_ADMIN | /admin/interviews/[id] | button HR Decision | PASS | Click selected tab and exposed its panel |
| 8876dcb348189817 | SUPER_ADMIN | /admin/interviews/[id] | button Interview Summary | PASS | Click selected tab and exposed its panel |
| e133d8a83f215f00 | SUPER_ADMIN | /admin/interviews/[id] | button Questions & Answers | PASS | Click selected tab and exposed its panel |
| d176b9234d355e9b | SUPER_ADMIN | /admin/interviews/[id] | button AI Assessment | PASS | Click selected tab and exposed its panel |
| 4b7a609bec3b8fda | SUPER_ADMIN | /admin/interviews/[id] | button Recording | PASS | Click selected tab and exposed its panel |
| 3eaf59de3c0daca3 | SUPER_ADMIN | /admin/interviews/[id] | button Review answers | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 58220092310ddbe3 | SUPER_ADMIN | /admin/interviews/[id] | button Watch Recording | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 06f10a091586089f | SUPER_ADMIN | @staff-navigation | a 14Total Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 14aa655aef37a4f5 | SUPER_ADMIN | @staff-navigation | a 6Interviews Completed | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 452f05934a1aa717 | SUPER_ADMIN | @staff-navigation | a 6Awaiting HR Review | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6aa12e4189a46f57 | SUPER_ADMIN | @staff-navigation | a 0Selected CandidatesSelected through joined · unique candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 4bde150f05cc1399 | SUPER_ADMIN | @staff-navigation | a 14ApplicationsScoped pipeline applications | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 7dd809ab9a89d7cb | SUPER_ADMIN | @staff-navigation | a 5Active & Pending InterviewsPending, in progress or paused | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 98b1ba10bac97022 | SUPER_ADMIN | @staff-navigation | a 12Available RecordingsPlayable video segments | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 458c447d99a7ed22 | SUPER_ADMIN | @staff-navigation | a 56Active UsersCandidates & staff in PostgreSQL | NOT TESTED | Internal destination inventoried; destination route checked separately |
| fb310362b98f13be | SUPER_ADMIN | @staff-navigation | a View Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 293c8ee1504832a9 | SUPER_ADMIN | @staff-navigation | a Review Interviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 89ceb234fd09b56b | SUPER_ADMIN | @staff-navigation | a Manage Recruitment Pipeline | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 2b4a1a5a169af9c2 | SUPER_ADMIN | @staff-navigation | a View Reports | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 3422a7e9d9f8f94d | SUPER_ADMIN | @staff-navigation | a View all reviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 095fafa42eeee333 | SUPER_ADMIN | /admin | a Open /admin/interviews/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| ae1776221ae568d5 | SUPER_ADMIN | /admin/pipeline | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| 04334e595dd94709 | SUPER_ADMIN | @staff-navigation | a Manage / Add Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d10a09f0c15624a0 | SUPER_ADMIN | /admin/pipeline | button Active pipeline6 | PASS | Click selected tab and exposed its panel |
| cf0742c11a70d511 | SUPER_ADMIN | /admin/pipeline | button Awaiting interview8 | PASS | Click selected tab and exposed its panel |
| 8f9ffd85322c981c | SUPER_ADMIN | /admin/pipeline | button Not selected / Withdrawn0 | PASS | Tab selection exposes corresponding panel |
| aa13797bfc439ba8 | SUPER_ADMIN | /admin/pipeline | input Search pipeline | PASS | Input accepts and retains edited value |
| fb853fe22a26bb81 | SUPER_ADMIN | /admin/pipeline | button Role | PASS | All 3 options selected, visible value verified, original restored |
| 66e0644278c01e18 | SUPER_ADMIN | /admin/pipeline | button Interview | PASS | All 8 options selected, visible value verified, original restored |
| dc7420ca9954060e | SUPER_ADMIN | /admin/pipeline | button Recruiter | PASS | All 30 options selected, visible value verified, original restored |
| 16b90e369a53a436 | SUPER_ADMIN | /admin/pipeline | button Quick actions for Fictional FE Recording Verification | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 4835bbe4d1d8e3f1 | SUPER_ADMIN | @staff-navigation | a settings | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 1a994cad6f83840a | SUPER_ADMIN | /admin/settings/accounts | button Create Staff Account | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| cbe58fbc27538259 | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-7223ebe9-2ec0-4165-9b57-c92cd8f3f95f@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0bc68c66400289aa | SUPER_ADMIN | /admin/settings/accounts | button Deactivate | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 65230921861dbc3e | SUPER_ADMIN | /admin/settings/accounts | button Revoke Sessions | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8b1ac916d2642368 | SUPER_ADMIN | /admin/settings/accounts | button Delete User | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 619ad3d03facd22d | SUPER_ADMIN | /admin/settings/accounts | select Role for qa-reviewer-25404119-fa0f-4319-9152-4ab463676e42@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 3312aec4112f0c4f | SUPER_ADMIN | /admin/settings/accounts | select Role for qa-recruiter-25404119-fa0f-4319-9152-4ab463676e42@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a445e52d55ea803b | SUPER_ADMIN | /admin/settings/accounts | select Role for qa-hr_manager-25404119-fa0f-4319-9152-4ab463676e42@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e9cb0467acf55184 | SUPER_ADMIN | /admin/settings/accounts | select Role for qa-reviewer-b04f83b6-ac0d-4815-be56-f8e64b00f3ca@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 7558fbdc7b2aa6b2 | SUPER_ADMIN | /admin/settings/accounts | select Role for qa-recruiter-b04f83b6-ac0d-4815-be56-f8e64b00f3ca@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0a66cf784e9df67f | SUPER_ADMIN | /admin/settings/accounts | select Role for qa-hr_manager-b04f83b6-ac0d-4815-be56-f8e64b00f3ca@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a5a5b94332d00701 | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-9b317f27-d8c3-47ef-9a8a-1944674b1423@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| ff04d8a649ddd457 | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-476d3e35-abb9-46fd-98ee-af241b72bf9d@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| c95a71ece95f0425 | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-533deee8-14f6-42b3-9b70-e625adc078e5@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 74863f6761a155fa | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-fd0edd8a-a2ac-4059-b3a8-e7342895e9f5@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e705b000ee4de798 | SUPER_ADMIN | /admin/settings/accounts | select Role for hr-recruiter-516f322b-78d5-4f13-ae86-db4cfa3244df@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e4a9d657c861b871 | SUPER_ADMIN | /admin/settings/accounts | select Role for recruiter-516f322b-78d5-4f13-ae86-db4cfa3244df@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 118b735b644837ea | SUPER_ADMIN | /admin/settings/accounts | select Role for hr-recruiter-c69cf8cd-ebd3-47bd-a308-e068e6d55648@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 1e9988676006f645 | SUPER_ADMIN | /admin/settings/accounts | select Role for recruiter-c69cf8cd-ebd3-47bd-a308-e068e6d55648@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| aabb65e02cbdee0c | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-e676b7f4-cc8c-4e92-94db-8c326b9eacf6@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 2652ba3e5d378a58 | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-d1ada300-87ea-4fac-8158-129042156b8c@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 9e44f17d53a27206 | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-282bb092-7850-40b2-b71e-b6794247ec26@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| f2d339994ea4b4d7 | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-b425bd92-9389-4dd4-929f-603d87dc495a@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| eba3fa9b45893d7f | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-3be7a0cd-96bc-4ee2-a8d9-7cce4f181da6@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0f0c068d88f5eba1 | SUPER_ADMIN | /admin/settings/accounts | select Role for reviewer-9db02f2e-2807-43c6-9af0-904ae421db82@example.test | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a0ae347deca13daf | SUPER_ADMIN | @staff-navigation | a Account security | NOT TESTED | Internal destination inventoried; destination route checked separately |
| b9a3d9dd05247483 | SUPER_ADMIN | @staff-navigation | a Admin accounts | NOT TESTED | Internal destination inventoried; destination route checked separately |
| ccfcbe7e54aeb8e6 | SUPER_ADMIN | /admin/settings | button Light | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| aa40f3353b382976 | SUPER_ADMIN | /admin/settings | button Dark | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 73bd8ad1045d8c69 | SUPER_ADMIN | /admin/settings | button System | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 703e5053a2302430 | SUPER_ADMIN | /admin/settings | button Reduce motion | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| c338bfa9c93dbff8 | SUPER_ADMIN | /admin/settings | button Compact tables | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| ae9e01d085b79b52 | SUPER_ADMIN | @staff-navigation | a Open Account Security | NOT TESTED | Internal destination inventoried; destination route checked separately |
| aa14c3b75874e9a6 | SUPER_ADMIN | @staff-navigation | a Open Interview Configuration | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 4374bcc5655e82e8 | SUPER_ADMIN | @staff-navigation | a Open Assessment Configuration | NOT TESTED | Internal destination inventoried; destination route checked separately |
| c4e7b4c83c956ebf | SUPER_ADMIN | @staff-navigation | a Open System Administration | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 2bbc95d4644e70ab | SUPER_ADMIN | /admin/team | button Create User | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 4d9de7af693a48c2 | SUPER_ADMIN | /admin/team | button All users | PASS | Tab selection exposes corresponding panel |
| f16c760c6b9ca394 | SUPER_ADMIN | /admin/team | button Candidates | PASS | Tab selection exposes corresponding panel |
| 01c8890826ff9450 | SUPER_ADMIN | /admin/team | button Staff | PASS | Tab selection exposes corresponding panel |
| 5a552ed1d4a369b2 | SUPER_ADMIN | /admin/team | input Search users | PASS | Input accepts and retains edited value |
| 0d03f69db4b9cf91 | SUPER_ADMIN | /admin/team | button Status | PASS | All 4 options selected, visible value verified, original restored |
| 24a6c63c518e6039 | SUPER_ADMIN | /admin/team | button View user | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 4da560823752574b | SUPER_ADMIN | /admin/team | button Edit user | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| f580f9133e6511a7 | SUPER_ADMIN | /admin/team | button Deactivate | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 92a8140d9977d22f | SUPER_ADMIN | /admin/team | button Delete user | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| c8616e506c9fa2c3 | SUPER_ADMIN | /admin/team | button Linked candidate records cannot hold staff roles | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| fcd94f3d4ec25d1f | SUPER_ADMIN | /admin/team | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 5c2da5f96a276fc4 | SUPER_ADMIN | /admin/team | button Previous page | PASS | Pagination returns to page one |
| cc9e1b06014395de | SUPER_ADMIN | /admin/team | button Next page | PASS | Pagination advances page indicator |
| 9bddc7b78fce83b5 | SUPER_ADMIN | /admin/settings/security | input Current Password | PASS | Edited field retains its value |
| ebea117ca9a5dbd9 | SUPER_ADMIN | /admin/settings/security | button Show Current Password | PASS | Password visibility shows Current Password |
| fbdf9d7a1b1c2cb9 | SUPER_ADMIN | /admin/settings/security | input New Password | PASS | Edited field retains its value |
| 5298a34727526a5f | SUPER_ADMIN | /admin/settings/security | button Show New Password | PASS | Password visibility shows New Password |
| 9c63599d9a6e78b1 | SUPER_ADMIN | /admin/settings/security | input Confirm New Password | PASS | Edited field retains its value |
| f3ac6bca931de278 | SUPER_ADMIN | /admin/settings/security | button Show Confirm New Password | PASS | Password visibility shows Confirm New Password |
| d1851f80f4c5dca3 | SUPER_ADMIN | /admin/settings/security | button Change Password | PASS | Password mismatch rejected without mutation |
| a2a2c825869e93fa | SUPER_ADMIN | /admin/settings/security | button Sign Out All Sessions | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d149ed2e536864dd | SUPER_ADMIN | @staff-navigation | a Back to workspace | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 258568af6228c95e | HR_MANAGER | @staff-navigation | a InterviewOS home | PASS | Navigation reaches /admin |
| e9ac9bdca829c11b | HR_MANAGER | @staff-navigation | a Dashboard | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 37177116aaf0cc44 | HR_MANAGER | @staff-navigation | a Candidates | PASS | Navigation reaches /admin/candidates |
| fad5aa3486f8a0be | HR_MANAGER | @staff-navigation | a Interviews | PASS | Navigation reaches /admin/interviews |
| fe352d4c0871ac84 | HR_MANAGER | @staff-navigation | a Recruitment Pipeline | PASS | Navigation reaches /admin/pipeline |
| e3f95009b97fbbd1 | HR_MANAGER | @staff-navigation | a AI Assessments | PASS | Navigation reaches /admin/assessments |
| 95f70c28b67b9ba0 | HR_MANAGER | @staff-navigation | a Analytics & Reports | PASS | Navigation reaches /admin/analytics |
| 405320e190e11939 | HR_MANAGER | @staff-navigation | a Interview Setup | PASS | Navigation reaches /admin/interview-setup |
| 91fef14549ea3025 | HR_MANAGER | @staff-navigation | a Settings | PASS | Navigation reaches /admin/settings |
| 40ea3ab6e22f5254 | HR_MANAGER | @staff-navigation | a Rubric Configuration | PASS | Navigation reaches /admin/assessments/rubrics |
| cbc3a54f5bc9963d | HR_MANAGER | @staff-navigation | a Account Security | PASS | Navigation reaches /admin/settings/security |
| e21986e7438690cc | HR_MANAGER | @staff-navigation | a Help | PASS | Navigation reaches /admin/help |
| bde2f4699fbe7078 | HR_MANAGER | @shared-header | button Collapse sidebar | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8bb356aef12ffa46 | HR_MANAGER | @staff-navigation | a Workspace | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6fcc32eb5ab76aee | HR_MANAGER | @shared-header | button Search candidates, interviews, and pages | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d6fe4013bccc3f45 | HR_MANAGER | @shared-header | button Change theme | PASS | Theme menu opens |
| 21fb68e7b458ae79 | HR_MANAGER | @shared-header | button Notifications | PASS | Notification popover opens |
| 800dd8e1a60f3331 | HR_MANAGER | @shared-header | button Account menu | PASS | Account menu opens |
| 95d6805b921aa9dd | HR_MANAGER | /admin/analytics | button Date range | PASS | All 3 options selected, visible value verified, original restored |
| fcc22a1b2b093443 | HR_MANAGER | /admin/assessments | button Archived Records | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 1ba96be4e40e86ee | HR_MANAGER | @staff-navigation | a Reference rubric management & AI usage | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 17dab08a9f197af1 | HR_MANAGER | /admin/assessments | a Open /admin/assessments/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| faf4bd58498f20dd | HR_MANAGER | @staff-navigation | a assessments | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6f154465cbfd1ff1 | HR_MANAGER | /admin/assessments/rubrics | button Prepare eight initial drafts | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| eff170c2758fdf52 | HR_MANAGER | /admin/assessments/rubrics | button Approve all latest drafts | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8bd40966026652cc | HR_MANAGER | /admin/assessments/rubrics | select FE-001 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 381d16635ffab0f5 | HR_MANAGER | /admin/assessments/rubrics | button Generate fictional draft with LLM | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 833bb079e041b5bb | HR_MANAGER | /admin/assessments/rubrics | select FE-002 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| de20fb2e415f89af | HR_MANAGER | /admin/assessments/rubrics | select FE-003 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e3e6730f9e21b5e4 | HR_MANAGER | /admin/assessments/rubrics | select FE-004 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 95e9e3542902d92c | HR_MANAGER | /admin/assessments/rubrics | select QA-001 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 12dc63b416ca3e1e | HR_MANAGER | /admin/assessments/rubrics | select CSR-001 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 14dc3df2b82685d3 | HR_MANAGER | /admin/assessments/rubrics | select CSR-002 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a41b2599fbb68751 | HR_MANAGER | /admin/assessments/rubrics | select CSR-003 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a881556cac402e0d | HR_MANAGER | /admin/assessments/rubrics | select CSR-004 version history | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 7549376036dd0a65 | HR_MANAGER | /admin/assessments/[id] | a Open /admin/interviews/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 213a718213cce804 | HR_MANAGER | /admin/assessments/[id] | button Retry AI Assessment | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| f1a6a37297cddaf0 | HR_MANAGER | /admin/assessments/[id] | button Export PDF | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| dfc8dd9acec85a3c | HR_MANAGER | /admin/assessments/[id] | select Report version | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 78d689111516dc00 | HR_MANAGER | /admin/assessments/[id] | textarea HR note or inaccurate finding | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 939bc05f73441cf7 | HR_MANAGER | /admin/assessments/[id] | select Question to correct | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 201b8dc9e29b0719 | HR_MANAGER | /admin/assessments/[id] | select Corrected relevance | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 3b8d39693e4829b9 | HR_MANAGER | /admin/assessments/[id] | button Save note / correction | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| dea938cf419f0004 | HR_MANAGER | /admin/assessments/[id] | button Mark reviewed | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 7d73b3b32488f3f3 | HR_MANAGER | /admin/assessments/[id] | button Request new report version | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| bb05afd8328f3e15 | HR_MANAGER | /admin/candidates | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| 7aee6ffa1831a79c | HR_MANAGER | /admin/candidates | button Add Candidate | PASS | Add Candidate opens creation form |
| 5880b4f70edebabb | HR_MANAGER | /admin/candidates | input Search candidates | PASS | Input accepts and retains edited value |
| b38fea6a8d99dcbd | HR_MANAGER | /admin/candidates | button Applied role | PASS | All 3 options selected, visible value verified, original restored |
| 9707cf960939002f | HR_MANAGER | /admin/candidates | button Interview status | PASS | All 8 options selected, visible value verified, original restored |
| 90c67cf473b9bd74 | HR_MANAGER | /admin/candidates | button Recruitment stage | PASS | All 19 options selected, visible value verified, original restored |
| 80df0617fd83bdb7 | HR_MANAGER | /admin/candidates | button Recruiter | PASS | All 30 options selected, visible value verified, original restored |
| bc71c6eb7bd41f6e | HR_MANAGER | /admin/candidates | button Application date | PASS | All 4 options selected, visible value verified, original restored |
| a05f2312c5a62084 | HR_MANAGER | /admin/candidates | button Sort by Applied | PASS | Sorting direction indicator updates |
| 80a025841736934e | HR_MANAGER | /admin/candidates | button Sort by Last updated | PASS | Sorting direction indicator updates |
| e99807ab8044db94 | HR_MANAGER | /admin/candidates | a Open /admin/candidates/[id] | PASS | Search returns exact persisted candidate and opens its profile |
| 73167cccb451609f | HR_MANAGER | /admin/candidates | button Delete User | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 185e35c8f28150ae | HR_MANAGER | /admin/candidates | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 9220e8ffa3088009 | HR_MANAGER | /admin/candidates | button Previous page | PASS | Pagination returns to page one |
| 6a31a85262577d85 | HR_MANAGER | /admin/candidates | button Next page | PASS | Pagination advances page indicator |
| ae900acc1a5df7b0 | HR_MANAGER | @staff-navigation | a candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 22a5929d38efd70f | HR_MANAGER | /admin/candidates/[id] | button View Interview | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| bec4f2bdeb3c64ce | HR_MANAGER | /admin/candidates/[id] | button Update Status | PASS | Recruitment status dialog opens |
| 3cf62398a0299c86 | HR_MANAGER | /admin/candidates/[id] | button Overview | PASS | Click selected tab and exposed its panel |
| b63abd88ae7c8f90 | HR_MANAGER | /admin/candidates/[id] | button Interview | PASS | Click selected tab and exposed its panel |
| cbb770f13e73fec0 | HR_MANAGER | /admin/candidates/[id] | button Assessment | PASS | Click selected tab and exposed its panel |
| 6ee85b9e41090008 | HR_MANAGER | /admin/candidates/[id] | button Activity | PASS | Click selected tab and exposed its panel |
| 4f48709df5129ac2 | HR_MANAGER | /admin/candidates/[id] | button HR Notes3 | PASS | Click selected tab and exposed its panel |
| 2705b2e33629ae06 | HR_MANAGER | /admin/candidates/[id] | button Assign recruiter | PASS | Recruiter assignment persisted to PostgreSQL |
| ac50251e65f8a161 | HR_MANAGER | /admin/candidates/[id] | button Deactivate Portal Access | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e0cf5f24f5a9e634 | HR_MANAGER | /admin/candidates/[id] | button Permanently Delete User | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 7ab427c8812379e2 | HR_MANAGER | /admin/help | a Contact support | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 41302e994377c2df | HR_MANAGER | @staff-navigation | a Review an interviewOpen Interviews → Review Required, watch the session, read the transcript, then shortlist or mark for | NOT TESTED | Internal destination inventoried; destination route checked separately |
| acd66638795ce660 | HR_MANAGER | @staff-navigation | a Move candidatesDrag cards in the Recruitment Pipeline, or use the card menu to move with the keyboard. | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d03f2c2ce01e51b5 | HR_MANAGER | /admin/help | a Present the demoSettings → Demo Controls lets you reset data, simulate completions, and preview error states. | NOT TESTED | Internal destination inventoried; destination route checked separately |
| fd509e6f9130cd8b | HR_MANAGER | /admin/help | button Does the AI make hiring decisions? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 2dd46d7843c139a8 | HR_MANAGER | /admin/help | button Is video analysed for emotions or expressions? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e08a88094199447e | HR_MANAGER | /admin/help | button Where is demo data stored? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 647f67b5453b7285 | HR_MANAGER | /admin/help | button Is the login secure? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 3fa556b8936e4ae4 | HR_MANAGER | /admin/interview-setup | button Customer Sales Representative (Fresher) | PASS | Click selected tab and exposed its panel |
| 09aab2401b7776b1 | HR_MANAGER | /admin/interview-setup | button Experienced FE Closer | PASS | Click selected tab and exposed its panel |
| fb449d0e69a05cbc | HR_MANAGER | /admin/interview-setup | button Disposable QA question set | PASS | Click selected tab and exposed its panel |
| b133ee0e980cce4d | HR_MANAGER | @staff-navigation | a interview setup | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 08f458a148191408 | HR_MANAGER | /admin/interviews | button Archived Records | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d6632ff338a16114 | HR_MANAGER | /admin/interviews | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| d1e58dc633b19e64 | HR_MANAGER | /admin/interviews | button All Interviews | PASS | Tab selection exposes corresponding panel |
| f2c58b7720719c15 | HR_MANAGER | /admin/interviews | button Pending | PASS | Tab selection exposes corresponding panel |
| 0515c51eff853123 | HR_MANAGER | /admin/interviews | button In Progress | PASS | Tab selection exposes corresponding panel |
| d07348628113fd8e | HR_MANAGER | /admin/interviews | button Completed | PASS | Tab selection exposes corresponding panel |
| 7d233c3f675cbd33 | HR_MANAGER | /admin/interviews | button Review Required | PASS | Tab selection exposes corresponding panel |
| 19179db502d4601c | HR_MANAGER | /admin/interviews | input Search interviews | PASS | Input accepts and retains edited value |
| b3852cc92015f118 | HR_MANAGER | /admin/interviews | button Status | PASS | All 8 options selected, visible value verified, original restored |
| e19c55c0df2d75b7 | HR_MANAGER | /admin/interviews | button Role | PASS | All 3 options selected, visible value verified, original restored |
| e5305863535e1743 | HR_MANAGER | /admin/interviews | button Issued | PASS | All 4 options selected, visible value verified, original restored |
| 11af3832dde2e22d | HR_MANAGER | /admin/interviews | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 2304724e044b65df | HR_MANAGER | /admin/interviews | button Previous page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 6658d6d74a8f2fe6 | HR_MANAGER | /admin/interviews | button Next page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 319a51eb5fbc96f0 | HR_MANAGER | @staff-navigation | a interviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 73c5de0a8df8f5f5 | HR_MANAGER | /admin/interviews/[id] | a Open /admin/candidates/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| a73a21ca3e5d51fb | HR_MANAGER | /admin/interviews/[id] | button HR Decision | PASS | Click selected tab and exposed its panel |
| 6cce7338eaa71ccf | HR_MANAGER | /admin/interviews/[id] | button Interview Summary | PASS | Click selected tab and exposed its panel |
| 1767dbc711e6b9e4 | HR_MANAGER | /admin/interviews/[id] | button Questions & Answers | PASS | Click selected tab and exposed its panel |
| 05b58d7e4ddd539a | HR_MANAGER | /admin/interviews/[id] | button AI Assessment | PASS | Click selected tab and exposed its panel |
| 81d309fc29d7506d | HR_MANAGER | /admin/interviews/[id] | button Recording | PASS | Recording tab exposes persisted recovered segments |
| 6529f38457c49a35 | HR_MANAGER | /admin/interviews/[id] | button Review answers | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d89648e29eb0e4d5 | HR_MANAGER | /admin/interviews/[id] | button Watch Recording | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 1c3971ecab5899e1 | HR_MANAGER | @staff-navigation | a 14Total Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 3c7940f7010d535a | HR_MANAGER | @staff-navigation | a 6Interviews Completed | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 16d6e8223e3fdcb7 | HR_MANAGER | @staff-navigation | a 6Awaiting HR Review | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6a6e0ae7afa70f46 | HR_MANAGER | @staff-navigation | a 0Selected CandidatesSelected through joined · unique candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d4e1ce8b43451b66 | HR_MANAGER | @staff-navigation | a 14ApplicationsScoped pipeline applications | NOT TESTED | Internal destination inventoried; destination route checked separately |
| e2b98269305717bf | HR_MANAGER | @staff-navigation | a 5Active & Pending InterviewsPending, in progress or paused | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 72fd07e3a9a45384 | HR_MANAGER | @staff-navigation | a 12Available RecordingsPlayable video segments | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 942e8a4956fc0183 | HR_MANAGER | @staff-navigation | a View Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 98514455f4564e49 | HR_MANAGER | @staff-navigation | a Review Interviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6677dd9671012b95 | HR_MANAGER | @staff-navigation | a Manage Recruitment Pipeline | NOT TESTED | Internal destination inventoried; destination route checked separately |
| feaf5a331b4cc355 | HR_MANAGER | @staff-navigation | a View Reports | NOT TESTED | Internal destination inventoried; destination route checked separately |
| e59e520a4a85d4f8 | HR_MANAGER | @staff-navigation | a View all reviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 061aa3de0789e79f | HR_MANAGER | /admin | a Open /admin/interviews/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 636b48bf0644afbd | HR_MANAGER | /admin/pipeline | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| b2e2294609ab93f0 | HR_MANAGER | @staff-navigation | a Manage / Add Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 2f83caa6a8da9564 | HR_MANAGER | /admin/pipeline | button Active pipeline6 | PASS | Click selected tab and exposed its panel |
| fcbdb5c13bf88e64 | HR_MANAGER | /admin/pipeline | button Awaiting interview8 | PASS | Click selected tab and exposed its panel |
| cb3ea5d6fb0e7eed | HR_MANAGER | /admin/pipeline | button Not selected / Withdrawn0 | PASS | Tab selection exposes corresponding panel |
| 9e7dbff4f15a3448 | HR_MANAGER | /admin/pipeline | input Search pipeline | PASS | Input accepts and retains edited value |
| 33c27b64130bc9bf | HR_MANAGER | /admin/pipeline | button Role | PASS | All 3 options selected, visible value verified, original restored |
| 494ce82bbce9c302 | HR_MANAGER | /admin/pipeline | button Interview | PASS | All 8 options selected, visible value verified, original restored |
| 122684d29cb1a23d | HR_MANAGER | /admin/pipeline | button Recruiter | PASS | All 30 options selected, visible value verified, original restored |
| bdbf68dc9dc22549 | HR_MANAGER | /admin/pipeline | button Quick actions for Fictional FE Recording Verification | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 3d93eecd5d24ccbd | HR_MANAGER | @staff-navigation | a settings | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 67042773b0b12f02 | HR_MANAGER | @staff-navigation | a Account security | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 27155a4f2de0b032 | HR_MANAGER | @staff-navigation | a Admin accounts | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 9daf0647eb6ff0f4 | HR_MANAGER | /admin/settings | button Light | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 1c2088dbae2d4e9e | HR_MANAGER | /admin/settings | button Dark | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| de767c0013152d28 | HR_MANAGER | /admin/settings | button System | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 64a1c6950921c345 | HR_MANAGER | /admin/settings | button Reduce motion | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 40d773d0f42ff911 | HR_MANAGER | /admin/settings | button Compact tables | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 30d0b50eb0591594 | HR_MANAGER | @staff-navigation | a Open Account Security | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6f9c95c9200596d0 | HR_MANAGER | @staff-navigation | a Open Interview Configuration | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 72dede90ef2d1127 | HR_MANAGER | @staff-navigation | a Open Assessment Configuration | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 9ba3e7b34f590770 | HR_MANAGER | /admin/settings/security | input Current Password | PASS | Edited field retains its value |
| aaef821a6a536ec2 | HR_MANAGER | /admin/settings/security | button Show Current Password | PASS | Password visibility shows Current Password |
| 5611bb685dc2f851 | HR_MANAGER | /admin/settings/security | input New Password | PASS | Edited field retains its value |
| 244fa4902df4f76e | HR_MANAGER | /admin/settings/security | button Show New Password | PASS | Password visibility shows New Password |
| 551dd8cad6ac640e | HR_MANAGER | /admin/settings/security | input Confirm New Password | PASS | Edited field retains its value |
| 1f7df929eee2f59c | HR_MANAGER | /admin/settings/security | button Show Confirm New Password | PASS | Password visibility shows Confirm New Password |
| fe5b3450e20e5d5a | HR_MANAGER | /admin/settings/security | button Change Password | PASS | Password mismatch rejected without mutation |
| 9376ab7a47584010 | HR_MANAGER | /admin/settings/security | button Sign Out All Sessions | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 2c36ad9bdf0fe98e | HR_MANAGER | @staff-navigation | a Back to workspace | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 16c04189d1f66354 | RECRUITER | @staff-navigation | a InterviewOS home | PASS | Navigation reaches /admin |
| 5e25a1b960167247 | RECRUITER | @staff-navigation | a Dashboard | NOT TESTED | Internal destination inventoried; destination route checked separately |
| fa2ad2dad0dfc8b3 | RECRUITER | @staff-navigation | a Candidates | PASS | Navigation reaches /admin/candidates |
| b07cb8c950aeda31 | RECRUITER | @staff-navigation | a Interviews | PASS | Navigation reaches /admin/interviews |
| fea9143526cce4b6 | RECRUITER | @staff-navigation | a Recruitment Pipeline | PASS | Navigation reaches /admin/pipeline |
| 11cb321a0e12ca7c | RECRUITER | @staff-navigation | a AI Assessments | PASS | Navigation reaches /admin/assessments |
| c1c1aca595ac13a3 | RECRUITER | @staff-navigation | a Analytics & Reports | PASS | Navigation reaches /admin/analytics |
| 7e0ef2d073203fb1 | RECRUITER | @staff-navigation | a Interview Setup | PASS | Navigation reaches /admin/interview-setup |
| 2a5ca85d9d5785d2 | RECRUITER | @staff-navigation | a Settings | PASS | Navigation reaches /admin/settings |
| bab0e35f76a61397 | RECRUITER | @staff-navigation | a Account Security | PASS | Navigation reaches /admin/settings/security |
| cbc35f09783919bb | RECRUITER | @staff-navigation | a Help | PASS | Navigation reaches /admin/help |
| 7aac412faddb8012 | RECRUITER | @shared-header | button Collapse sidebar | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 00b885ea51a9d438 | RECRUITER | @staff-navigation | a Workspace | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d9449626658a5534 | RECRUITER | @shared-header | button Search candidates, interviews, and pages | PASS | Workspace search dialog opens |
| eb8355756843e074 | RECRUITER | @shared-header | button Change theme | PASS | Theme menu opens |
| 402455c1c48458b1 | RECRUITER | @shared-header | button Notifications | PASS | Notification popover opens |
| 49eeb680ebacea81 | RECRUITER | @shared-header | button Account menu | PASS | Account menu opens |
| e4a28a18e75ad8b6 | RECRUITER | /admin/analytics | button Date range | PASS | All 3 options selected, visible value verified, original restored |
| 166216ac803af0e7 | RECRUITER | @staff-navigation | a Reference rubric management & AI usage | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 0084e266b9c036a6 | RECRUITER | /admin/assessments | a Open /admin/assessments/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| e8a08936a8ed8372 | RECRUITER | @staff-navigation | a assessments | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 4e348e733c2b75db | RECRUITER | /admin/assessments/[id] | a Open /admin/interviews/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 61f2d195077b71ae | RECRUITER | /admin/assessments/[id] | button Retry AI Assessment | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 99f5731e5c7ad0e4 | RECRUITER | /admin/assessments/[id] | button Export PDF | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| b88d93c5fdc6e0de | RECRUITER | /admin/assessments/[id] | select Report version | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 02c23ea4ad04ac80 | RECRUITER | /admin/assessments/[id] | textarea HR note or inaccurate finding | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 3d3a012d69e1e591 | RECRUITER | /admin/assessments/[id] | select Question to correct | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 4c0db8b9a71e452d | RECRUITER | /admin/assessments/[id] | select Corrected relevance | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 19d06898110c19cd | RECRUITER | /admin/assessments/[id] | button Save note / correction | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 39014e9990872ea9 | RECRUITER | /admin/assessments/[id] | button Mark reviewed | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| f3743e41dc0dffe1 | RECRUITER | /admin/assessments/[id] | button Request new report version | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| fab203afdbd38ee2 | RECRUITER | /admin/candidates | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| 63cfb94fea1b24a6 | RECRUITER | /admin/candidates | button Add Candidate | PASS | Add Candidate opens creation form |
| 1412ab779ffe7649 | RECRUITER | /admin/candidates | input Search candidates | PASS | Input accepts and retains edited value |
| eace8164bcf402d8 | RECRUITER | /admin/candidates | button Applied role | PASS | All 3 options selected, visible value verified, original restored |
| 4df63de30a442ca9 | RECRUITER | /admin/candidates | button Interview status | PASS | All 8 options selected, visible value verified, original restored |
| 24341241a04ae3a9 | RECRUITER | /admin/candidates | button Recruitment stage | PASS | All 19 options selected, visible value verified, original restored |
| 7342d6c6147b3c93 | RECRUITER | /admin/candidates | button Application date | PASS | All 4 options selected, visible value verified, original restored |
| e9da2f6185b9bbf6 | RECRUITER | /admin/candidates | button Sort by Applied | PASS | Sorting direction indicator updates |
| 9afd50a44bf3e68a | RECRUITER | /admin/candidates | button Sort by Last updated | PASS | Sorting direction indicator updates |
| 7d5d73197567f062 | RECRUITER | /admin/candidates | a Open /admin/candidates/[id] | PASS | Search returns exact persisted candidate and opens its profile |
| 717937764ae05a20 | RECRUITER | /admin/candidates | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 1936f6cfc818be00 | RECRUITER | /admin/candidates | button Previous page | PASS | Pagination returns to page one |
| 9529fdfba369d04f | RECRUITER | /admin/candidates | button Next page | PASS | Pagination advances page indicator |
| 28845378446fa715 | RECRUITER | @staff-navigation | a candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| b1de88cc11e2af5b | RECRUITER | /admin/candidates/[id] | button View Interview | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 9c638867ee2756d7 | RECRUITER | /admin/candidates/[id] | button Update Status | PASS | Recruitment status dialog opens |
| a421a77bb084b942 | RECRUITER | /admin/candidates/[id] | button Overview | PASS | Click selected tab and exposed its panel |
| 5d66a80ef8b76af3 | RECRUITER | /admin/candidates/[id] | button Interview | PASS | Click selected tab and exposed its panel |
| 24bd168aec3fd5d1 | RECRUITER | /admin/candidates/[id] | button Assessment | PASS | Click selected tab and exposed its panel |
| 015bf231f01389bd | RECRUITER | /admin/candidates/[id] | button Activity | PASS | Click selected tab and exposed its panel |
| 74adf6c9c6d44c49 | RECRUITER | /admin/candidates/[id] | button HR Notes3 | PASS | Click selected tab and exposed its panel |
| 7eb7857e3bc58a9e | RECRUITER | /admin/candidates/[id] | button Deactivate Portal Access | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| ad1214df4ae732f7 | RECRUITER | /admin/help | a Contact support | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| c52a530593a993b1 | RECRUITER | @staff-navigation | a Review an interviewOpen Interviews → Review Required, watch the session, read the transcript, then shortlist or mark for | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 9b89ab5537b8cb13 | RECRUITER | @staff-navigation | a Move candidatesDrag cards in the Recruitment Pipeline, or use the card menu to move with the keyboard. | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 89db585661ea6eda | RECRUITER | /admin/help | a Present the demoSettings → Demo Controls lets you reset data, simulate completions, and preview error states. | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 2ebaf75196d53e03 | RECRUITER | /admin/help | button Does the AI make hiring decisions? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 90622ad7cc48a78d | RECRUITER | /admin/help | button Is video analysed for emotions or expressions? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 706bdab5c8a011a6 | RECRUITER | /admin/help | button Where is demo data stored? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a7e9288f6518b8a7 | RECRUITER | /admin/help | button Is the login secure? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 9e03e740ded28759 | RECRUITER | /admin/interview-setup | button Customer Sales Representative (Fresher) | PASS | Click selected tab and exposed its panel |
| fa3bde16e4f9f6c6 | RECRUITER | /admin/interview-setup | button Experienced FE Closer | PASS | Click selected tab and exposed its panel |
| b81e09420ed8875e | RECRUITER | /admin/interview-setup | button Disposable QA question set | PASS | Click selected tab and exposed its panel |
| f23c00d56e517a2e | RECRUITER | @staff-navigation | a interview setup | NOT TESTED | Internal destination inventoried; destination route checked separately |
| dd09fed9d1e7d7d0 | RECRUITER | /admin/interviews | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| 13dc545031ea6470 | RECRUITER | /admin/interviews | button All Interviews | PASS | Tab selection exposes corresponding panel |
| bd087887a9b633db | RECRUITER | /admin/interviews | button Pending | PASS | Tab selection exposes corresponding panel |
| 8fa180c66da52084 | RECRUITER | /admin/interviews | button In Progress | PASS | Tab selection exposes corresponding panel |
| 5ddba2882cd5f8fd | RECRUITER | /admin/interviews | button Completed | PASS | Tab selection exposes corresponding panel |
| 3b985fe1a3fbc16b | RECRUITER | /admin/interviews | button Review Required | PASS | Tab selection exposes corresponding panel |
| 59dbd07a839051c1 | RECRUITER | /admin/interviews | input Search interviews | PASS | Input accepts and retains edited value |
| b5b26c44cf8eb414 | RECRUITER | /admin/interviews | button Status | PASS | All 8 options selected, visible value verified, original restored |
| 0c2c3137818fed31 | RECRUITER | /admin/interviews | button Role | PASS | All 3 options selected, visible value verified, original restored |
| a6ef599f6c4c5217 | RECRUITER | /admin/interviews | button Issued | PASS | All 4 options selected, visible value verified, original restored |
| 4c0cf18f3f14cad5 | RECRUITER | /admin/interviews | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| f896fcd4c1e4f2f2 | RECRUITER | /admin/interviews | button Previous page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| b7d65800d2f11dbc | RECRUITER | /admin/interviews | button Next page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| ba98a9c1287401e5 | RECRUITER | @staff-navigation | a interviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d2cd4fd80fe4303a | RECRUITER | /admin/interviews/[id] | a Open /admin/candidates/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 82b0b7d1800a4c8d | RECRUITER | /admin/interviews/[id] | button HR Decision | PASS | Click selected tab and exposed its panel |
| 4e7b26a2830b9969 | RECRUITER | /admin/interviews/[id] | button Interview Summary | PASS | Click selected tab and exposed its panel |
| c5b4e6efe826aede | RECRUITER | /admin/interviews/[id] | button Questions & Answers | PASS | Click selected tab and exposed its panel |
| 95ff9c2940c19cfc | RECRUITER | /admin/interviews/[id] | button AI Assessment | PASS | Click selected tab and exposed its panel |
| f7415d11642f751d | RECRUITER | /admin/interviews/[id] | button Recording | PASS | Click selected tab and exposed its panel |
| 502bce750b1510a9 | RECRUITER | /admin/interviews/[id] | button Review answers | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 7a5d6fc1e14ad0b5 | RECRUITER | /admin/interviews/[id] | button Watch Recording | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 38a4edda4e4fcdf5 | RECRUITER | @staff-navigation | a 15Total Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6a3ab165583e18ef | RECRUITER | @staff-navigation | a 6Interviews Completed | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 9d9ee768b83e29d0 | RECRUITER | @staff-navigation | a 6Awaiting HR Review | NOT TESTED | Internal destination inventoried; destination route checked separately |
| cae1192df345bb3a | RECRUITER | @staff-navigation | a 0Selected CandidatesSelected through joined · unique candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| c66fbb3775094410 | RECRUITER | @staff-navigation | a 15ApplicationsScoped pipeline applications | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 46159f498ffba6ee | RECRUITER | @staff-navigation | a 6Active & Pending InterviewsPending, in progress or paused | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 573d667c789ea46e | RECRUITER | @staff-navigation | a 12Available RecordingsPlayable video segments | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 5452f25fef797cda | RECRUITER | @staff-navigation | a View Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 746a79d45b370fa4 | RECRUITER | @staff-navigation | a Review Interviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| c47ed3d5ce6d5b65 | RECRUITER | @staff-navigation | a Manage Recruitment Pipeline | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6d64eafe62101f5e | RECRUITER | @staff-navigation | a View Reports | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 7e64377ed280ba26 | RECRUITER | @staff-navigation | a View all reviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 947fbdd11903cc7b | RECRUITER | /admin | a Open /admin/interviews/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 462b18c92d1c403f | RECRUITER | /admin/pipeline | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| 9bc285aea226d168 | RECRUITER | @staff-navigation | a Manage / Add Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| cbc050dbc794cd88 | RECRUITER | /admin/pipeline | button Active pipeline6 | PASS | Click selected tab and exposed its panel |
| b07a7814647a5294 | RECRUITER | /admin/pipeline | button Awaiting interview9 | PASS | Click selected tab and exposed its panel |
| 43cef72ad483f644 | RECRUITER | /admin/pipeline | button Not selected / Withdrawn0 | PASS | Tab selection exposes corresponding panel |
| b3dbcde6887b7b52 | RECRUITER | /admin/pipeline | input Search pipeline | PASS | Input accepts and retains edited value |
| dabc5764e2601838 | RECRUITER | /admin/pipeline | button Role | PASS | All 3 options selected, visible value verified, original restored |
| be8cfed797079c3d | RECRUITER | /admin/pipeline | button Interview | PASS | All 8 options selected, visible value verified, original restored |
| 52b9aadba34dcec4 | RECRUITER | /admin/pipeline | button Quick actions for Fictional FE Recording Verification | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0bfee55b46af6b8f | RECRUITER | @staff-navigation | a settings | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d77cda9380f6c51f | RECRUITER | @staff-navigation | a Account security | NOT TESTED | Internal destination inventoried; destination route checked separately |
| c90025358e28a1da | RECRUITER | @staff-navigation | a Admin accounts | NOT TESTED | Internal destination inventoried; destination route checked separately |
| fbf741e379a0764b | RECRUITER | /admin/settings | button Light | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 527beab1624d06a2 | RECRUITER | /admin/settings | button Dark | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 375e3d5fc91bb051 | RECRUITER | /admin/settings | button System | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 80d86f7620b307a0 | RECRUITER | /admin/settings | button Reduce motion | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 3ad4b39761642c58 | RECRUITER | /admin/settings | button Compact tables | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 4420da98191b2d79 | RECRUITER | @staff-navigation | a Open Account Security | NOT TESTED | Internal destination inventoried; destination route checked separately |
| e1e4baa650326000 | RECRUITER | @staff-navigation | a Open Interview Configuration | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 51ca37d6fe897338 | RECRUITER | /admin/settings/security | input Current Password | PASS | Edited field retains its value |
| 153c43714d5583f3 | RECRUITER | /admin/settings/security | button Show Current Password | PASS | Password visibility shows Current Password |
| b18b6ac5f085b9b4 | RECRUITER | /admin/settings/security | input New Password | PASS | Edited field retains its value |
| 09bb186168dc82b7 | RECRUITER | /admin/settings/security | button Show New Password | PASS | Password visibility shows New Password |
| 16d906cc6712b796 | RECRUITER | /admin/settings/security | input Confirm New Password | PASS | Edited field retains its value |
| 868abe343f2e99b2 | RECRUITER | /admin/settings/security | button Show Confirm New Password | PASS | Password visibility shows Confirm New Password |
| e8334db07d3483d0 | RECRUITER | /admin/settings/security | button Change Password | PASS | Password mismatch rejected without mutation |
| 65c0c836c0c3e38d | RECRUITER | /admin/settings/security | button Sign Out All Sessions | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 1cc4986146f5bedb | RECRUITER | @staff-navigation | a Back to workspace | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 4e4321711e8297e4 | REVIEWER | @staff-navigation | a InterviewOS home | PASS | Navigation reaches /admin |
| caed2ec998a436b2 | REVIEWER | @staff-navigation | a Dashboard | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 113700be4a4c206c | REVIEWER | @staff-navigation | a Candidates | PASS | Navigation reaches /admin/candidates |
| 41c90d591a5c116e | REVIEWER | @staff-navigation | a Interviews | PASS | Navigation reaches /admin/interviews |
| a62bbb57a78bf1c7 | REVIEWER | @staff-navigation | a Recruitment Pipeline | PASS | Navigation reaches /admin/pipeline |
| 6f568f2b82ff1b10 | REVIEWER | @staff-navigation | a AI Assessments | PASS | Navigation reaches /admin/assessments |
| 8c3c1411279316b0 | REVIEWER | @staff-navigation | a Interview Setup | PASS | Navigation reaches /admin/interview-setup |
| 1e30984c2c2f553e | REVIEWER | @staff-navigation | a Settings | PASS | Navigation reaches /admin/settings |
| a6efc254e4351db3 | REVIEWER | @staff-navigation | a Account Security | PASS | Navigation reaches /admin/settings/security |
| 8bb85923df9230f6 | REVIEWER | @staff-navigation | a Help | PASS | Navigation reaches /admin/help |
| 88262ee173865e90 | REVIEWER | @shared-header | button Collapse sidebar | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| a134ffa407c57ac8 | REVIEWER | @staff-navigation | a Workspace | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 0fa532c6554b4225 | REVIEWER | @shared-header | button Search candidates, interviews, and pages | PASS | Workspace search dialog opens |
| 86c3eb66a933dd20 | REVIEWER | @shared-header | button Change theme | PASS | Theme menu opens |
| 4f8a93210472d827 | REVIEWER | @shared-header | button Notifications | PASS | Notification popover opens |
| 4bc09e10e0028819 | REVIEWER | @shared-header | button Account menu | PASS | Account menu opens |
| 97649ff8848e0914 | REVIEWER | /admin/analytics | button Date range | PASS | All 3 options selected, visible value verified, original restored |
| f65719f81654bb60 | REVIEWER | /admin/analytics | button Try Again | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 5fe07d904597d6f9 | REVIEWER | @staff-navigation | a Reference rubric management & AI usage | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 8f7599331536256d | REVIEWER | /admin/assessments | a Open /admin/assessments/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 87c57dd47c789864 | REVIEWER | @staff-navigation | a assessments | NOT TESTED | Internal destination inventoried; destination route checked separately |
| c54f2e60bf318b94 | REVIEWER | /admin/assessments/[id] | a Open /admin/interviews/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 220c6551f8ce192c | REVIEWER | /admin/assessments/[id] | button Retry AI Assessment | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 26b937f45b911b7a | REVIEWER | /admin/assessments/[id] | button Export PDF | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 4082f09147b03a0a | REVIEWER | /admin/assessments/[id] | select Report version | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| b75a72985c65102b | REVIEWER | /admin/assessments/[id] | textarea HR note or inaccurate finding | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 7f4391511e152c0d | REVIEWER | /admin/assessments/[id] | select Question to correct | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e12e85a15c8082e3 | REVIEWER | /admin/assessments/[id] | select Corrected relevance | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0938522cb2466a21 | REVIEWER | /admin/assessments/[id] | button Save note / correction | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 7d1f2125c0255ce2 | REVIEWER | /admin/assessments/[id] | button Mark reviewed | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 3b0f22733b9ab7c2 | REVIEWER | /admin/assessments/[id] | button Request new report version | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 884f5dc649a26c0b | REVIEWER | /admin/candidates | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| f7aea0b38a6f5608 | REVIEWER | /admin/candidates | input Search candidates | PASS | Input accepts and retains edited value |
| c7f9adeb853e2349 | REVIEWER | /admin/candidates | button Applied role | PASS | All 3 options selected, visible value verified, original restored |
| f95d7d790d1527ea | REVIEWER | /admin/candidates | button Interview status | PASS | All 8 options selected, visible value verified, original restored |
| 92c163b4314bfdb8 | REVIEWER | /admin/candidates | button Recruitment stage | PASS | All 19 options selected, visible value verified, original restored |
| d368d09a50553bb3 | REVIEWER | /admin/candidates | button Application date | PASS | All 4 options selected, visible value verified, original restored |
| a23fbcb45d558038 | REVIEWER | /admin/candidates | button Sort by Applied | PASS | Sorting direction indicator updates |
| d1f9bb08f117e2b7 | REVIEWER | /admin/candidates | button Sort by Last updated | PASS | Sorting direction indicator updates |
| 15476acb32c5f514 | REVIEWER | /admin/candidates | a Open /admin/candidates/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 83eb695fed20e066 | REVIEWER | /admin/candidates | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 41d680c34a203e2a | REVIEWER | /admin/candidates | button Previous page | PASS | Pagination returns to page one |
| acf5dd2afc9638cf | REVIEWER | /admin/candidates | button Next page | PASS | Pagination advances page indicator |
| c8c109cd2689c78a | REVIEWER | @staff-navigation | a candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 397198dcb06daf1b | REVIEWER | /admin/candidates/[id] | button View Interview | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0cdcf7e797d34ee2 | REVIEWER | /admin/candidates/[id] | button Overview | PASS | Click selected tab and exposed its panel |
| be2b1cc29827e098 | REVIEWER | /admin/candidates/[id] | button Interview | PASS | Click selected tab and exposed its panel |
| d03a1816dabc835d | REVIEWER | /admin/candidates/[id] | button Assessment | PASS | Click selected tab and exposed its panel |
| d9c543141b1fcfeb | REVIEWER | /admin/candidates/[id] | button Activity | PASS | Click selected tab and exposed its panel |
| 9b47de6a24d2c431 | REVIEWER | /admin/candidates/[id] | button HR Notes3 | PASS | Click selected tab and exposed its panel |
| c0f6b93f131cfeae | REVIEWER | /admin/help | a Contact support | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 4867f921b0faa150 | REVIEWER | @staff-navigation | a Review an interviewOpen Interviews → Review Required, watch the session, read the transcript, then shortlist or mark for | NOT TESTED | Internal destination inventoried; destination route checked separately |
| a7b2bc6066d95bac | REVIEWER | @staff-navigation | a Move candidatesDrag cards in the Recruitment Pipeline, or use the card menu to move with the keyboard. | NOT TESTED | Internal destination inventoried; destination route checked separately |
| b31ab5167d0d5328 | REVIEWER | /admin/help | a Present the demoSettings → Demo Controls lets you reset data, simulate completions, and preview error states. | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 65e9716549b6859a | REVIEWER | /admin/help | button Does the AI make hiring decisions? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 757ee957da08c42a | REVIEWER | /admin/help | button Is video analysed for emotions or expressions? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 5dccc56848bacc8d | REVIEWER | /admin/help | button Where is demo data stored? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 3231806bc8dd4129 | REVIEWER | /admin/help | button Is the login secure? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| cd774db50734ebdc | REVIEWER | /admin/interview-setup | button Customer Sales Representative (Fresher) | PASS | Click selected tab and exposed its panel |
| 182859bc07a01051 | REVIEWER | /admin/interview-setup | button Experienced FE Closer | PASS | Click selected tab and exposed its panel |
| b81f451a530c78db | REVIEWER | /admin/interview-setup | button Disposable QA question set | PASS | Click selected tab and exposed its panel |
| 5359d89af087b3a9 | REVIEWER | @staff-navigation | a interview setup | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 272c8af0f00b3934 | REVIEWER | /admin/interviews | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| c9fcde7864b35de3 | REVIEWER | /admin/interviews | button All Interviews | PASS | Tab selection exposes corresponding panel |
| 2de8e6001e3d7fcb | REVIEWER | /admin/interviews | button Pending | PASS | Tab selection exposes corresponding panel |
| dea5cf36cce31671 | REVIEWER | /admin/interviews | button In Progress | PASS | Tab selection exposes corresponding panel |
| 6486099bf3bfd0ee | REVIEWER | /admin/interviews | button Completed | PASS | Tab selection exposes corresponding panel |
| fa0cc3c9a6a9a71b | REVIEWER | /admin/interviews | button Review Required | PASS | Tab selection exposes corresponding panel |
| 4f946aa636142f3f | REVIEWER | /admin/interviews | input Search interviews | PASS | Input accepts and retains edited value |
| 912ea53ac0bc877b | REVIEWER | /admin/interviews | button Status | PASS | All 8 options selected, visible value verified, original restored |
| 8e66ed21db0e4f93 | REVIEWER | /admin/interviews | button Role | PASS | All 3 options selected, visible value verified, original restored |
| 0896bfd2360844cb | REVIEWER | /admin/interviews | button Issued | PASS | All 4 options selected, visible value verified, original restored |
| 7ce3ca99dbaf845c | REVIEWER | /admin/interviews | button Rows per page | PASS | Opened 3 options, selected last and restored prior value; remaining options not individually executed |
| 992b3047521ce410 | REVIEWER | /admin/interviews | button Previous page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| d268eab238aa8dda | REVIEWER | /admin/interviews | button Next page | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 60b017babe89751a | REVIEWER | @staff-navigation | a interviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 4e3419c0286e89e8 | REVIEWER | /admin/interviews/[id] | a Open /admin/candidates/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 9864165f478a48bb | REVIEWER | /admin/interviews/[id] | button HR Decision | PASS | Click selected tab and exposed its panel |
| 1d25ffeaca754e7a | REVIEWER | /admin/interviews/[id] | button Interview Summary | PASS | Click selected tab and exposed its panel |
| d89273849dc403e8 | REVIEWER | /admin/interviews/[id] | button Questions & Answers | PASS | Click selected tab and exposed its panel |
| cfb5e49b39712b75 | REVIEWER | /admin/interviews/[id] | button AI Assessment | PASS | Click selected tab and exposed its panel |
| 2421a950a9fb0026 | REVIEWER | /admin/interviews/[id] | button Recording | PASS | Click selected tab and exposed its panel |
| 2696e09f944f0840 | REVIEWER | /admin/interviews/[id] | button Review answers | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 2aae5d8e7a98f62e | REVIEWER | /admin/interviews/[id] | button Watch Recording | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 967deeff3b597e3e | REVIEWER | @staff-navigation | a View Candidates | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 5893c7f2eacd1283 | REVIEWER | @staff-navigation | a Review Interviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 1fc6924210f287c4 | REVIEWER | @staff-navigation | a Manage Recruitment Pipeline | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 2d0e8860bd450a74 | REVIEWER | @staff-navigation | a View all reviews | NOT TESTED | Internal destination inventoried; destination route checked separately |
| a1ecb3b0353a2f58 | REVIEWER | /admin | a Open /admin/interviews/[id] | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 0540494ed92083e2 | REVIEWER | /admin/pipeline | button Refresh | PASS | Refresh performs successful API fetch and re-enables control |
| 8df8295f7bd3fdcd | REVIEWER | /admin/pipeline | button Active pipeline7 | PASS | Click selected tab and exposed its panel |
| 225276daa3cb0491 | REVIEWER | /admin/pipeline | button Awaiting interview8 | PASS | Click selected tab and exposed its panel |
| 0d8e21858c82ea17 | REVIEWER | /admin/pipeline | button Not selected / Withdrawn0 | PASS | Tab selection exposes corresponding panel |
| 43c1c4ae90a2f614 | REVIEWER | /admin/pipeline | input Search pipeline | PASS | Input accepts and retains edited value |
| 66103afe71d6b096 | REVIEWER | /admin/pipeline | button Role | PASS | All 3 options selected, visible value verified, original restored |
| e9b3c882f194b2e1 | REVIEWER | /admin/pipeline | button Interview | PASS | All 8 options selected, visible value verified, original restored |
| 3b9a486419d25d12 | REVIEWER | /admin/pipeline | button Quick actions for Fictional FE Recording Verification | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| cc282f8f6114f064 | REVIEWER | @staff-navigation | a settings | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 03ef13e7ec274c8e | REVIEWER | @staff-navigation | a Account security | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 9a121ab58e965c5e | REVIEWER | @staff-navigation | a Admin accounts | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6477d60d2b1ee431 | REVIEWER | /admin/settings | button Light | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 461bafcd60e23863 | REVIEWER | /admin/settings | button Dark | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| b38592909c061bd0 | REVIEWER | /admin/settings | button System | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| f503ba7394f43394 | REVIEWER | /admin/settings | button Reduce motion | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 73f161dfa1329e4d | REVIEWER | /admin/settings | button Compact tables | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 1f473dd44b49246d | REVIEWER | @staff-navigation | a Open Account Security | NOT TESTED | Internal destination inventoried; destination route checked separately |
| e2881e82da77dcaf | REVIEWER | @staff-navigation | a Open Interview Configuration | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 08e8dee55643260c | REVIEWER | /admin/settings/security | input Current Password | PASS | Edited field retains its value |
| db7a5f59061a1503 | REVIEWER | /admin/settings/security | button Show Current Password | PASS | Password visibility shows Current Password |
| 8b0bcc7a7fff00f7 | REVIEWER | /admin/settings/security | input New Password | PASS | Edited field retains its value |
| 625d50021611585a | REVIEWER | /admin/settings/security | button Show New Password | PASS | Password visibility shows New Password |
| d6c96ccca482ea9b | REVIEWER | /admin/settings/security | input Confirm New Password | PASS | Edited field retains its value |
| 9755de6881542b19 | REVIEWER | /admin/settings/security | button Show Confirm New Password | PASS | Password visibility shows Confirm New Password |
| ca268bef9e454c26 | REVIEWER | /admin/settings/security | button Change Password | PASS | Password mismatch rejected without mutation |
| 31f01050280d2d5b | REVIEWER | /admin/settings/security | button Sign Out All Sessions | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| ca41bc24a602a560 | REVIEWER | @staff-navigation | a Back to workspace | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 0c2a4800b89633e8 | PUBLIC | /admin/login | a Candidate site | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 376cefb313c760d7 | PUBLIC | @shared-header | button Change theme | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| b3ee5c4e7ab8b825 | PUBLIC | /admin/login | input Email Address | PASS | Auth field accepts edited value for local validation |
| 74d5c7b31a27c616 | PUBLIC | /admin/login | input Password | PASS | Auth field accepts edited value for local validation |
| 44f71b079ad91675 | PUBLIC | /admin/login | button Show password | PASS | Password visibility toggles |
| 08172c3de9a76523 | PUBLIC | /admin/login | button Sign In | PASS | Malformed email rejected by local form validation |
| 62d88778fefde4af | PUBLIC | /candidate/login | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 769ba22020ad1e11 | PUBLIC | /candidate/login | a Back to interview homeHome | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 513215b0469573ac | PUBLIC | /candidate/login | input Email address | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 60489c1431cca1da | PUBLIC | /candidate/login | input Password | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d50f8605c9b683a8 | PUBLIC | /candidate/login | button Show password | PASS | Password visibility toggles |
| e41e98d738ca9a68 | PUBLIC | /candidate/login | button Forgot password? | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 28c7f4d8a92c23ef | PUBLIC | /candidate/login | button Sign In | PASS | Malformed email rejected by local form validation |
| 1cda6916c91cdc22 | PUBLIC | /candidate/login | button Continue with Google | BLOCKED | Live Google OAuth is unavailable; no popup credentials or live identity used |
| 96c8b49a20c37c7f | PUBLIC | /candidate/login | a Sign Up | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d78a51a5bd83a230 | PUBLIC | /candidate/signup | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 6b83a9bcf7a02038 | PUBLIC | /candidate/signup | a Back to interview homeHome | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 478082a5b59facd3 | PUBLIC | /candidate/signup | input Full name | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8e2e0ec035e4f669 | PUBLIC | /candidate/signup | input Email address | PASS | Auth field accepts edited value for local validation |
| 93c4d239b47219d9 | PUBLIC | /candidate/signup | input Password | PASS | Auth field accepts edited value for local validation |
| 4f23d0b339f7f30c | PUBLIC | /candidate/signup | button Show password | PASS | Password visibility toggles |
| 0d899dcfbfea74d3 | PUBLIC | /candidate/signup | input Confirm password | PASS | Auth field accepts edited value for local validation |
| 6f8b1b5c9bd454d8 | PUBLIC | /candidate/signup | button Create Account | PASS | Malformed email rejected by local form validation |
| e3e2dceadde6e066 | PUBLIC | /candidate/signup | a Sign In | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 89e4d4bce9cbe9ff | PUBLIC | / | a Skip to content | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0e32a36aa6342461 | PUBLIC | / | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 8f80ff4529f81b83 | PUBLIC | / | a Overview | PASS | Landing navigation targets the matching section |
| b79be97cc37ea03a | PUBLIC | / | a How It Works | PASS | Landing navigation targets the matching section |
| 396e4d3bb3bc805c | PUBLIC | / | a Interview Process | PASS | Landing navigation targets the matching section |
| 35b935a566dd6e53 | PUBLIC | / | a Preparation | PASS | Landing navigation targets the matching section |
| d3683e030b2d6400 | PUBLIC | / | a FAQs | PASS | Landing navigation targets the matching section |
| 73cf7fe84e8e1b39 | PUBLIC | / | a Candidate Login | NOT TESTED | Internal destination inventoried; destination route checked separately |
| b1442ddc77190dc3 | PUBLIC | / | a Start Interview | NOT TESTED | Internal destination inventoried; destination route checked separately |
| edf7f01d00c08ed1 | PUBLIC | / | a Start Your Interview | NOT TESTED | Internal destination inventoried; destination route checked separately |
| f958b100c641bc4b | PUBLIC | / | button Choose a quiet place | PASS | Preparation checkbox toggles on |
| 93c2bd5a403e5369 | PUBLIC | / | button Use a stable internet connection | PASS | Preparation checkbox toggles on |
| e3e02c387f320348 | PUBLIC | / | button Check microphone permissions | PASS | Preparation checkbox toggles on |
| 10d0b7bc0558f178 | PUBLIC | / | button Check camera permissions | PASS | Preparation checkbox toggles on |
| 21aa67f316058eb4 | PUBLIC | / | button Ensure sufficient lighting | PASS | Preparation checkbox toggles on |
| 421915809dc38ea7 | PUBLIC | / | button Keep your device charged | PASS | Preparation checkbox toggles on |
| be5bb8ebfcba8809 | PUBLIC | / | button Read each question carefully | PASS | Preparation checkbox toggles on |
| 60fc0329db514bb1 | PUBLIC | / | button Answer clearly and naturally | PASS | Preparation checkbox toggles on |
| 5d0bc27a69fb65b3 | PUBLIC | / | button Avoid unnecessary interruptions | PASS | Preparation checkbox toggles on |
| ade56cb543ac800c | PUBLIC | / | button Review consent information before beginning | PASS | Preparation checkbox toggles on |
| c3d99fa8593c1539 | PUBLIC | / | a Read the Privacy Notice | NOT TESTED | Internal destination inventoried; destination route checked separately |
| cce9b839f8f5e4a6 | PUBLIC | / | a Request assistance | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| badf9f615e5f46e7 | PUBLIC | / | a Contact support | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 48857259c151b69f | PUBLIC | / | button How long does the AI interview take? | PASS | FAQ expands and displays its associated answer |
| b5256e351643b4de | PUBLIC | / | button Do I need a camera and microphone? | PASS | FAQ expands and displays its associated answer |
| 7d67b8f2ccbbfa30 | PUBLIC | / | button Can I complete the interview on mobile? | PASS | FAQ expands and displays its associated answer |
| c38c18dd56001740 | PUBLIC | / | button What if my internet disconnects? | PASS | FAQ expands and displays its associated answer |
| 8549b98d0baa6d5b | PUBLIC | / | button Can I return to an unfinished interview? | PASS | FAQ expands and displays its associated answer |
| 04f602347a72bc18 | PUBLIC | / | button Who will review my interview? | PASS | FAQ expands and displays its associated answer |
| 87e2f8ad916d7621 | PUBLIC | / | button Is the interview automatically evaluated? | PASS | FAQ expands and displays its associated answer |
| 403eb5f3f5440e5c | PUBLIC | / | button What happens after submission? | PASS | FAQ expands and displays its associated answer |
| e685f78909d63f99 | PUBLIC | / | button What if I have a technical or accessibility issue? | PASS | FAQ expands and displays its associated answer |
| 70d6ad8359ac1c16 | PUBLIC | / | button Can I request an alternative assessment? | PASS | FAQ expands and displays its associated answer |
| 63824aa8d92c26ef | PUBLIC | / | a Review Instructions | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8652847ce887c47f | PUBLIC | / | a Interview Instructions | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| cfff075cc6479ab5 | PUBLIC | / | a Privacy Notice | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 30e75cf73111f3d6 | PUBLIC | / | a Help & Support | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| c0838f1a46c0df1e | PUBLIC | / | a Recruiter access | NOT TESTED | Internal destination inventoried; destination route checked separately |
| ffec1b42ec361649 | PUBLIC | /privacy | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 02b99b59ba852144 | PUBLIC | /privacy | a Back | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 7a96910592547405 | PUBLIC | /privacy | a Questions? Contact the recruitment team | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| d90ebb31a6143036 | CANDIDATE | /candidate/complete-profile | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| c1713f8ecb2ce85e | CANDIDATE | /candidate/complete-profile | a Back to interview homeHome | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 4bc1fa6904a66e7a | CANDIDATE | @shared-header | button Change theme | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8358e381a969f12a | CANDIDATE | /candidate/complete-profile | input Full name | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 74ea287466c88036 | CANDIDATE | /candidate/complete-profile | button Save and Continue | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 06d3f878819a0801 | CANDIDATE | /candidate/complete-profile | button Sign out | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 816eb8f09ccc9c62 | CANDIDATE | /candidate/interview/complete | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 12c92a8fa52e9fd7 | CANDIDATE | /candidate/interview/complete | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 6dd80042d15558d4 | CANDIDATE | /candidate/interview/complete | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| fe6354376685d9ef | CANDIDATE | @shared-header | button Account menu | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0c0df5dd99d4f6be | CANDIDATE | /candidate/interview/complete | a Return to Interview Portal | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 43e4a430d389842e | CANDIDATE | /candidate/interview/consent | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d521860d85e4aa88 | CANDIDATE | /candidate/interview/consent | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| ea2a55dc563af133 | CANDIDATE | /candidate/interview/consent | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 2454348e8c7d3693 | CANDIDATE | /candidate/interview/consent | a Return to Interview Portal | NOT TESTED | Internal destination inventoried; destination route checked separately |
| ac8420846e2eeb3e | CANDIDATE | /candidate/interview/equipment | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 0735573d8749158c | CANDIDATE | /candidate/interview/equipment | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8f3088f147485505 | CANDIDATE | /candidate/interview/equipment | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| eaa4e657699fc701 | CANDIDATE | /candidate/interview/equipment | a Return to Interview Portal | NOT TESTED | Internal destination inventoried; destination route checked separately |
| bad02ebe7859c151 | CANDIDATE | /candidate/interview/instructions | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 827f105e950eebf5 | CANDIDATE | /candidate/interview/instructions | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 71f7d61d1620af34 | CANDIDATE | /candidate/interview/instructions | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 4082afd08e1cc3e7 | CANDIDATE | /candidate/interview/instructions | a Return to Interview Portal | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 0d6226d6e51f3f38 | CANDIDATE | /candidate/interview | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 4b48d1cb269e7b24 | CANDIDATE | /candidate/interview | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 0739ad47422a6f30 | CANDIDATE | /candidate/interview | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 1c68d211b7d299f5 | CANDIDATE | /candidate/interview/practice | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 9164eddb0776b510 | CANDIDATE | /candidate/interview/practice | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 9be3ada8642ebb98 | CANDIDATE | /candidate/interview/practice | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| a2a844faf6d18d02 | CANDIDATE | /candidate/interview/practice | a Return to Interview Portal | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 13d30a53630e7a48 | CANDIDATE | /candidate/interview/resume | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| fed92d7a30eca73d | CANDIDATE | /candidate/interview/resume | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 82be73c9f01d1114 | CANDIDATE | /candidate/interview/resume | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| ed62450edf6e65bb | CANDIDATE | /candidate/interview/resume | a Return to Interview Portal | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 1178f42080780379 | CANDIDATE | /candidate/interview/session | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 3a0b5eeac50ff138 | CANDIDATE | /candidate/interview/session | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 44b1570f021e7109 | CANDIDATE | /candidate/interview/session | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 3fb81c1552691842 | CANDIDATE | /candidate/interview/session | a Return to Interview Portal | NOT TESTED | Internal destination inventoried; destination route checked separately |
| bf34acf1d5715476 | CANDIDATE | /candidate/interview/unavailable | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| c743bb989334c6d3 | CANDIDATE | /candidate/interview/unavailable | a Try Again | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 98aaa15db05fea93 | CANDIDATE | /candidate/interview/unavailable | a Back to Interview Home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 101949a166cb0f01 | CANDIDATE | /candidate/interview/unavailable | button Sign out and use another account | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 8aaff98cd69080e9 | CANDIDATE | /candidate/login | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 3393fb708761a7f2 | CANDIDATE | /candidate/login | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 87b96e7bd6dc8f15 | CANDIDATE | /candidate/login | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 976d66a452528dcb | CANDIDATE | /candidate/onboarding | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 120920f06eab8d47 | CANDIDATE | /candidate/onboarding | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| e908d54d19ba62a2 | CANDIDATE | /candidate/onboarding | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| ac4b31caab25aa0e | CANDIDATE | /candidate/signup | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| a70f985b5174231c | CANDIDATE | /candidate/signup | a Back to interview homeHome | NOT TESTED | Internal destination inventoried; destination route checked separately |
| e1a959f6c4665160 | CANDIDATE | /candidate/signup | a Continue with this account | NOT TESTED | Internal destination inventoried; destination route checked separately |
| cc796fb42c48965b | CANDIDATE | /candidate/status | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 7cb21a8028432a38 | CANDIDATE | /candidate/status | button Help | NOT TESTED | Requires a dedicated mutation/state fixture; inventory alone does not prove the action |
| 23725dd1fa549c19 | CANDIDATE | /candidate/status | a Status | NOT TESTED | Internal destination inventoried; destination route checked separately |
| b0d0d7534f6dae1d | CANDIDATE | /candidate/status | a Back to Interview Home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| d72b7cd50d9ae67d | CANDIDATE | /candidate/verify-email | a InterviewOS home | NOT TESTED | Internal destination inventoried; destination route checked separately |
| 66e39ae407d47bcd | CANDIDATE | /candidate/verify-email | a Back to interview homeHome | NOT TESTED | Internal destination inventoried; destination route checked separately |
| dfac74731e964a15 | CANDIDATE | /candidate/verify-email | button I've Verified My Email | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| fee1aa4935d3b5be | CANDIDATE | /candidate/verify-email | button Resend Verification Email | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| f736d34abcaed799 | CANDIDATE | /candidate/verify-email | button Back to Login | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| 82476d7ba104c5dc | CANDIDATE | /candidate/verify-email | button Use a different email | NOT TESTED | Disabled at this fixture state; enabling precondition not exercised |
| c0aa450032d51c8d | SUPER_ADMIN | @staff-navigation | button Collapse sidebar | PASS | Sidebar collapses |
| f8f3a6fc1c1c2430 | SUPER_ADMIN | @staff-navigation | button Expand sidebar | PASS | Sidebar expands |
| e36b4eb3e9859f09 | SUPER_ADMIN | /admin | input Search candidates, interview IDs, roles, pages… | PASS | Input accepts and retains edited value |
| f236b0a6790a880d | SUPER_ADMIN | /admin | li Candidates | PASS | Workspace search result navigates to Candidates |
| 7bcab1a5b1868dd4 | SUPER_ADMIN | /admin | div Light | PASS | Theme preference saved: Light |
| eda1d8ca68f7c164 | SUPER_ADMIN | /admin | div Dark | PASS | Theme preference saved: Dark |
| 1e21864f7f77d580 | SUPER_ADMIN | /admin | div System | PASS | Theme preference saved: System |
| 45a73726978c0b6e | SUPER_ADMIN | /admin/settings/security | button Hide Current Password | PASS | Password visibility hides Current Password |
| cbbf3c77938fd148 | SUPER_ADMIN | /admin/settings/security | button Hide New Password | PASS | Password visibility hides New Password |
| 22ec8902bae268cf | SUPER_ADMIN | /admin/settings/security | button Hide Confirm New Password | PASS | Password visibility hides Confirm New Password |
| 2b531d470e70ec7d | SUPER_ADMIN | /admin | button Mark all read | PASS | Mark all read persisted on disposable recipient |
| b7f072a1940f95d9 | SUPER_ADMIN | /admin | div Settings | PASS | Account settings navigation |
| 74637c42ee274628 | SUPER_ADMIN | @shared-header | button Open navigation | PASS | Mobile navigation drawer opens |
| a2ed475a449d6960 | SUPER_ADMIN | /admin | button Close | PASS | Mobile drawer close works |
| fe2b2ce879c14aab | SUPER_ADMIN | /admin/candidates | button Cancel | PASS | Cancel closes candidate form without creating data |
| 586623aa0acd9a32 | SUPER_ADMIN | /admin/candidates | input Full name | PASS | Edited field retains its value |
| d46cbe3164329b47 | SUPER_ADMIN | /admin/candidates | input Email (required for portal) | PASS | Edited field retains its value |
| 35d443591a736f35 | SUPER_ADMIN | /admin/candidates | input Phone | PASS | Edited field retains its value |
| e73c638aebbb8340 | SUPER_ADMIN | /admin/candidates | input Location | PASS | Edited field retains its value |
| a93f8ef36dcf1312 | SUPER_ADMIN | /admin/candidates | button Create synced Firebase Candidate Portal account | PASS | Portal account toggle permits a profile-only fixture |
| c93fc38c96afa56a | SUPER_ADMIN | /admin/candidates | button Job role | PASS | Selected available Job role |
| bf1e7bf9f6157a65 | SUPER_ADMIN | /admin/candidates | button Create Candidate | PASS | Candidate creation returns 201 and closes form |
| 560a126dcacd03bf | SUPER_ADMIN | /admin/candidates/[id] | button New status | PASS | Selected allowed transition AI Interview Pending |
| fb0ef3005d09a81e | SUPER_ADMIN | /admin/candidates/[id] | textarea Note (optional, shown on the timeline) | PASS | Edited field retains its value |
| fcfccac71bd73b0c | HR_MANAGER | @staff-navigation | button Collapse sidebar | PASS | Sidebar collapses |
| 2466cdede46c4cd0 | SUPER_ADMIN | /admin/candidates/[id] | button Save Status | PASS | Status change saved and persisted |
| 9e5cf7cd2df70380 | HR_MANAGER | @staff-navigation | button Expand sidebar | PASS | Sidebar expands |
| c85f9f7e96cc3d47 | SUPER_ADMIN | /admin/candidates/[id] | button HR Notes | PASS | HR Notes panel opens |
| 2310344afd0df368 | HR_MANAGER | /admin | input Search candidates, interview IDs, roles, pages… | PASS | Input accepts and retains edited value |
| 45acad45e7fc8fdd | HR_MANAGER | /admin | li Candidates | PASS | Workspace search result navigates to Candidates |
| c8519cba81bb7be6 | HR_MANAGER | /admin | div Light | PASS | Theme preference saved: Light |
| f9d21b74f9526a89 | HR_MANAGER | /admin | div Dark | PASS | Theme preference saved: Dark |
| 8a40ba41a14f8d29 | HR_MANAGER | /admin | div System | PASS | Theme preference saved: System |
| 4c53fe225fc79c43 | HR_MANAGER | /admin | button Mark all read | PASS | Mark all read persisted on disposable recipient |
| 6f0452d37bf5b007 | HR_MANAGER | /admin | div Settings | PASS | Account settings navigation |
| 82963d02a636b319 | HR_MANAGER | @shared-header | button Open navigation | PASS | Mobile navigation drawer opens |
| 18a1aa307f380f36 | HR_MANAGER | /admin | button Close | PASS | Mobile drawer close works |
| 64a49c3487c945e2 | RECRUITER | @staff-navigation | button Collapse sidebar | PASS | Sidebar collapses |
| 478c6306bf0783f5 | RECRUITER | @staff-navigation | button Expand sidebar | PASS | Sidebar expands |
| d41cd8a860b947fc | RECRUITER | /admin | input Search candidates, interview IDs, roles, pages… | PASS | Input accepts and retains edited value |
| 418713a23d3d2853 | RECRUITER | /admin | li Candidates | PASS | Workspace search result navigates to Candidates |
| 31f0b02206df087b | RECRUITER | /admin | div Light | PASS | Theme preference saved: Light |
| 2683e932f640b2c7 | RECRUITER | /admin | div Dark | PASS | Theme preference saved: Dark |
| f138893c8c906f0d | RECRUITER | /admin | div System | PASS | Theme preference saved: System |
| a3660ea7cc6f9116 | RECRUITER | /admin | button Mark all read | PASS | Mark all read persisted on disposable recipient |
| af64b7c7468f584c | RECRUITER | /admin | div Settings | PASS | Account settings navigation |
| 0d69733389a6eb69 | RECRUITER | @shared-header | button Open navigation | PASS | Mobile navigation drawer opens |
| 58926d70498c4972 | RECRUITER | /admin | button Close | PASS | Mobile drawer close works |
| 3b936e664a4c040b | REVIEWER | @staff-navigation | button Collapse sidebar | PASS | Sidebar collapses |
| a65f21fa2e53ed8d | REVIEWER | @staff-navigation | button Expand sidebar | PASS | Sidebar expands |
| a621000c49c55d4f | REVIEWER | /admin | input Search candidates, interview IDs, roles, pages… | PASS | Input accepts and retains edited value |
| 99eb86fa66af7fcd | REVIEWER | /admin | li Candidates | PASS | Workspace search result navigates to Candidates |
| 63cf742ff1845777 | REVIEWER | /admin | div Light | PASS | Theme preference saved: Light |
| aec42fea22cbba5e | REVIEWER | /admin | div Dark | PASS | Theme preference saved: Dark |
| 90cc4646e2af5f70 | REVIEWER | /admin | div System | PASS | Theme preference saved: System |
| 50459c194e735659 | REVIEWER | /admin | button Mark all read | PASS | Mark all read persisted on disposable recipient |
| 303eb1bef34511d2 | REVIEWER | /admin | div Settings | PASS | Account settings navigation |
| c9b9695e43806134 | REVIEWER | @shared-header | button Open navigation | PASS | Mobile navigation drawer opens |
| 58be68eee2350f6c | REVIEWER | /admin | button Close | PASS | Mobile drawer close works |
| ce24fb1cd30fc3f9 | SUPER_ADMIN | /admin/candidates/[id] | button Add Remark | PASS | Remark dialog opens |
| d3683f17c2f3671a | SUPER_ADMIN | /admin/candidates/[id] | textarea Remark | PASS | Edited field retains its value |
| a4822a791fd581ce | SUPER_ADMIN | /admin/candidates/[id] | button Save Remark | PASS | HR remark saves successfully |
| 64f17681e00bff63 | HR_MANAGER | /admin/settings/security | button Hide Current Password | PASS | Password visibility hides Current Password |
| a695aa9bc63ec111 | HR_MANAGER | /admin/settings/security | button Hide New Password | PASS | Password visibility hides New Password |
| 8185303021159cd3 | HR_MANAGER | /admin/settings/security | button Hide Confirm New Password | PASS | Password visibility hides Confirm New Password |
| 53ee75bbbedde3d8 | HR_MANAGER | /admin/candidates | button Cancel | PASS | Cancel closes candidate form without creating data |
| 9be0687d896f3148 | HR_MANAGER | /admin/candidates | input Full name | PASS | Edited field retains its value |
| 758e31696f3b4c5d | HR_MANAGER | /admin/candidates | input Email (required for portal) | PASS | Edited field retains its value |
| afa11b3e7437459e | HR_MANAGER | /admin/candidates | input Phone | PASS | Edited field retains its value |
| 0b5852016bf1e425 | HR_MANAGER | /admin/candidates | input Location | PASS | Edited field retains its value |
| b836956b38e98bfc | HR_MANAGER | /admin/candidates | button Create synced Firebase Candidate Portal account | PASS | Portal account toggle permits a profile-only fixture |
| 05f10e76dd4a2ddc | HR_MANAGER | /admin/candidates | button Job role | PASS | Selected available Job role |
| 658d7a42925da77a | HR_MANAGER | /admin/candidates | button Create Candidate | PASS | Candidate creation returns 201 and closes form |
| 26a9894244f44418 | HR_MANAGER | /admin/candidates/[id] | button New status | PASS | Selected allowed transition AI Interview Pending |
| 8dcad175fc96dda2 | HR_MANAGER | /admin/candidates/[id] | textarea Note (optional, shown on the timeline) | PASS | Edited field retains its value |
| fc711ad47850182c | HR_MANAGER | /admin/candidates/[id] | button Save Status | PASS | Status change saved and persisted |
| c96bd5c3139f5bc2 | HR_MANAGER | /admin/candidates/[id] | button HR Notes | PASS | HR Notes panel opens |
| 3919fbfea0fcd9ef | HR_MANAGER | /admin/candidates/[id] | button Add Remark | PASS | Remark dialog opens |
| 1941acff081113f9 | HR_MANAGER | /admin/candidates/[id] | textarea Remark | PASS | Edited field retains its value |
| 0412c137bb8c6614 | HR_MANAGER | /admin/candidates/[id] | button Save Remark | PASS | HR remark saves successfully |
| 6aa93720b0d1038a | RECRUITER | /admin/settings/security | button Hide Current Password | PASS | Password visibility hides Current Password |
| 65711cf11325f040 | RECRUITER | /admin/settings/security | button Hide New Password | PASS | Password visibility hides New Password |
| ff216bf6f9ad8090 | RECRUITER | /admin/settings/security | button Hide Confirm New Password | PASS | Password visibility hides Confirm New Password |
| 90d5b1d9118c4f07 | RECRUITER | /admin/candidates | button Cancel | PASS | Cancel closes candidate form without creating data |
| 2c143c40e49b2abb | RECRUITER | /admin/candidates | input Full name | PASS | Edited field retains its value |
| 3a1ae270f420371e | RECRUITER | /admin/candidates | input Email (required for portal) | PASS | Edited field retains its value |
| c44cef9571557703 | RECRUITER | /admin/candidates | input Phone | PASS | Edited field retains its value |
| ef57d0f6154d36d3 | RECRUITER | /admin/candidates | input Location | PASS | Edited field retains its value |
| 8ba8f54c19f77a2f | RECRUITER | /admin/candidates | button Create synced Firebase Candidate Portal account | PASS | Portal account toggle permits a profile-only fixture |
| 6318c3f106369759 | RECRUITER | /admin/candidates | button Job role | PASS | Selected available Job role |
| 48b17ca9e26904fa | RECRUITER | /admin/candidates | button Create Candidate | PASS | Candidate creation returns 201 and closes form |
| c2807f6ae43874e7 | RECRUITER | /admin/candidates/[id] | button New status | PASS | Selected allowed transition AI Interview Pending |
| e16ccf28d47564f8 | RECRUITER | /admin/candidates/[id] | textarea Note (optional, shown on the timeline) | PASS | Edited field retains its value |
| 5a798b1d4d77b1fd | RECRUITER | /admin/candidates/[id] | button Save Status | PASS | Status change saved and persisted |
| f96490f5a2548b2e | RECRUITER | /admin/candidates/[id] | button HR Notes | PASS | HR Notes panel opens |
| 359b4b6fac284bac | RECRUITER | /admin/candidates/[id] | button Add Remark | PASS | Remark dialog opens |
| 726850946d78f8cf | RECRUITER | /admin/candidates/[id] | textarea Remark | PASS | Edited field retains its value |
| f546aab1051ff313 | RECRUITER | /admin/candidates/[id] | button Save Remark | PASS | HR remark saves successfully |
| c134514033ccf11b | REVIEWER | /admin/settings/security | button Hide Current Password | PASS | Password visibility hides Current Password |
| e2dc1d8e5c6abd0e | REVIEWER | /admin/settings/security | button Hide New Password | PASS | Password visibility hides New Password |
| dc73927a6c1b76c8 | REVIEWER | /admin/settings/security | button Hide Confirm New Password | PASS | Password visibility hides Confirm New Password |
| a6785427034267d5 | SUPER_ADMIN | /admin/pipeline | button Active pipeline7 | PASS | Tab selection exposes corresponding panel |
| d347b931b7d576d4 | SUPER_ADMIN | /admin/pipeline | button Awaiting interview12 | PASS | Tab selection exposes corresponding panel |
| 376c006267dda274 | HR_MANAGER | /admin/pipeline | button Active pipeline8 | PASS | Tab selection exposes corresponding panel |
| 9c8a27a174de7e3e | HR_MANAGER | /admin/pipeline | button Awaiting interview13 | PASS | Tab selection exposes corresponding panel |
| bc4f5f9d0da84e37 | RECRUITER | /admin/pipeline | button Active pipeline9 | PASS | Tab selection exposes corresponding panel |
| 46a6742a94b72cc3 | RECRUITER | /admin/pipeline | button Awaiting interview12 | PASS | Tab selection exposes corresponding panel |
| 7eddaf31fcbe00a9 | SUPER_ADMIN | /admin/assessments/[id] | summary Question 1 · FE Experience (FE-001) | PASS | Question finding disclosure reopens with exact persisted answer |
| 31632039c2a6aedc | SUPER_ADMIN | /admin/assessments/[id] | summary Question 2 · Performance & Results (FE-002) | PASS | Question finding disclosure reopens with exact persisted answer |
| b5b7719b899ff503 | SUPER_ADMIN | /admin/assessments/[id] | summary Question 3 · Objection Handling (FE-003) | PASS | Question finding disclosure reopens with exact persisted answer |
| f016d958d03c4084 | SUPER_ADMIN | /admin/assessments/[id] | summary Question 4 · Closing Strategy (FE-004) | PASS | Question finding disclosure reopens with exact persisted answer |
| 592df93fd77d401c | HR_MANAGER | /admin/assessments/[id] | summary Question 1 · FE Experience (FE-001) | PASS | Question finding disclosure reopens with exact persisted answer |
| 4bd33672d4a4a787 | HR_MANAGER | /admin/assessments/[id] | summary Question 2 · Performance & Results (FE-002) | PASS | Question finding disclosure reopens with exact persisted answer |
| 0d9248708172a21b | HR_MANAGER | /admin/assessments/[id] | summary Question 3 · Objection Handling (FE-003) | PASS | Question finding disclosure reopens with exact persisted answer |
| f4c46e2b3269fa52 | HR_MANAGER | /admin/assessments/[id] | summary Question 4 · Closing Strategy (FE-004) | PASS | Question finding disclosure reopens with exact persisted answer |
| 3bff5785b062d72d | REVIEWER | /admin/pipeline | button Active pipeline9 | PASS | Tab selection exposes corresponding panel |
| 9fcc5d4816c40966 | REVIEWER | /admin/pipeline | button Awaiting interview12 | PASS | Tab selection exposes corresponding panel |
| 30c7e0a948e1c1e9 | HR_MANAGER | /admin/interviews/[id] | button Recording segment | PASS | Saved segment decodes and playback time advances |
| 218b170d3ecf6514 | CANDIDATE | /candidate/interview/consent | button Agree and Continue | PASS | Normal and recovery browsers selected consent and reached equipment; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
| 03efe8116836e5f1 | CANDIDATE | /candidate/interview/session | button Retry Setup | PASS | Cancelled capture picker recovered; recording started and 13 parts persisted; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
| 431a4d60d2ed4f3c | CANDIDATE | /candidate/interview/session | button Start Voice Interview | PASS | Voice flow started; four-question session submitted; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
| 48f62bbcc6e41556 | CANDIDATE | /candidate/interview/session | button Start recording answer | PASS | Real Deepgram transcript obtained from synthetic speech; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
| 9b4ece5e2d09770f | CANDIDATE | /candidate/interview/session | button Stop recording answer | PASS | Transcript review displayed and exact transcript persisted; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
| df58d801db7965b2 | CANDIDATE | /candidate/interview/session | button Confirm Answer | PASS | Distinct confirmed answer persisted with exact question/version; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
| 10c6ee7825b21f83 | CANDIDATE | /candidate/interview/session | button Confirm & Submit | PASS | Fourth answer saved and session reached SUBMITTED/completion page; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
| f4ff27c65d7d0b7c | CANDIDATE | /candidate/interview/session | button Retry Saving | PASS | Injected unavailable save retried; draft retained and answer persisted; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
| ca083b5aea2a1ce0 | CANDIDATE | /candidate/interview/session | button Restore unsaved draft | PASS | Exact draft restored after refresh and subsequently persisted; qa2-live-voice-persistence.json / qa2-recovery-browser.json |
