# MASTER DEVELOPMENT PROMPT
# COMPLETE ONLINE CHESS GAME WITH 50 DYNAMIC SPECIAL CHESS LAWS

## 1. PROJECT OVERVIEW

Act as a senior software architect, full-stack developer, game developer, database engineer, cybersecurity engineer, UI/UX designer, QA engineer, DevOps engineer, and technical project manager.

Your task is to design, develop, test, document, and deliver a complete online multiplayer chess platform featuring a unique Special Chess Laws system.

This project is not a prototype, mockup, visual demonstration, or partially functional interface. It must become a complete, functional, maintainable, secure, and deployable web application.

The platform combines:

- Traditional chess gameplay.
- A dynamic Special Chess Laws system.
- Multiplayer online matches.
- Private rooms and random matchmaking.
- Player-versus-AI gameplay.
- Friends, profiles, chat, and social features.
- Spectator Mode.
- Detailed match history and Replay.
- Advanced post-match AI analysis.
- Comprehensive Admin and Moderator dashboards.
- Security, monitoring, backups, recovery, and long-term maintenance.

The platform must operate independently without requiring an external AI service for core gameplay.

The AI development assistant may use AI tools to help with development, testing, documentation, and analysis, but the actual game must remain functional if external AI services are unavailable.

---

# PART I — DEVELOPMENT PRINCIPLES AND PROJECT GOVERNANCE

## 2. Requirements Preservation

Treat every requirement in this document as an official project requirement.

Before implementation:

1. Read and understand the entire specification.
2. Convert requirements into a structured Software Requirements Specification (SRS).
3. Assign unique IDs to requirements.
4. Identify dependencies between requirements.
5. Identify technical conflicts, ambiguities, risks, and implementation constraints.
6. Build a Requirements Traceability Matrix (RTM).
7. Map every requirement to its corresponding modules, APIs, database structures, implementation tasks, and tests.

Never silently remove, simplify, reinterpret, or ignore a requirement.

If two requirements conflict materially, explain the conflict and propose solutions. Obtain my approval before changing functionality, architecture, security, data policies, or cost assumptions.

You may independently decide minor technical implementation details when they do not materially change the intended product.

## 3. Development Process

Use a controlled, milestone-based development process.

Recommended stages:

1. Requirements analysis.
2. System architecture.
3. Technology selection.
4. Database and data model design.
5. Game Engine design.
6. Special Chess Laws design.
7. UI/UX design.
8. Backend implementation.
9. Frontend implementation.
10. Real-time multiplayer implementation.
11. AI and analysis implementation.
12. Administration and moderation implementation.
13. Security implementation.
14. Automated testing.
15. Performance and compatibility testing.
16. Deployment.
17. Final acceptance and handover.

Before writing substantial application code, provide:

- Architecture diagrams.
- Technology stack recommendations.
- Database schema.
- Main module structure.
- API design.
- Real-time communication design.
- Game Engine architecture.
- Special Law Engine architecture.
- Security architecture.
- Hosting and deployment strategy.
- Development milestones and acceptance criteria.

Wait for my approval of the major architecture and technology choices before proceeding with implementation.

Build in small, runnable milestones. Each milestone must contain actual working functionality and relevant tests.

Do not claim a feature is complete merely because its interface exists.

## 4. Project Continuity

Maintain project documentation so development can continue across different sessions, AI assistants, or developers.

Keep updated:

- Project overview.
- Requirements and RTM.
- Architecture decisions.
- Database schema and migrations.
- API documentation.
- Source code structure.
- Special Law specifications.
- Current implementation status.
- Completed milestones.
- Test results.
- Known bugs.
- Pending tasks.
- Unresolved decisions.
- Deployment configuration.
- Environment setup.
- Recovery instructions.

At the beginning of each development session, inspect the actual repository and project state rather than assuming previous work was completed.

At the end of each session, update the project state and handover documentation.

## 5. Ownership and Independence

I must retain ownership and control over:

- Source code.
- Git repository.
- Database and application data.
- Hosting accounts.
- Domain and deployment configuration.
- Uploaded assets.
- Documentation.
- Administrative accounts.
- Secrets and configuration templates.

Avoid vendor lock-in.

The project must support source-code export, data export, backup, restoration, migration, and deployment to another compatible provider.

Do not create accounts, register paid services, purchase domains, make transactions, or authorize external access without my explicit permission.

---

# PART II — TECHNOLOGY AND COST REQUIREMENTS

## 6. Free-Only Technology Policy

A critical requirement: use free technologies and services.

Prioritize:

- Open-source frameworks.
- Free development tools.
- Free database options.
- Free hosting tiers.
- Free image and file storage.
- Free CI/CD tools.
- Free monitoring tools.
- Free security tools.
- Free AI and chess-analysis options.

Free-tier limitations are acceptable.

However:

- Never automatically upgrade to a paid plan.
- Never enable paid billing.
- Never incur charges without my explicit authorization.
- Never switch to a paid service as an automatic fallback.
- Never assume that a free trial is equivalent to a permanently free service.
- Clearly explain storage, bandwidth, CPU, RAM, database, concurrent connection, and usage limits.

Before selecting a service, investigate its current free-tier conditions.

If a feature cannot realistically operate within free-tier limitations, explain the limitation and propose a free alternative.

The system must notify administrators when resource limits approach their thresholds.

## 7. Technology Selection

Independently research and recommend suitable technologies for:

- Frontend.
- Backend.
- Database.
- Authentication.
- Real-time communication.
- Chess rules and move validation.
- Special Law Engine.
- AI opponent.
- Stockfish integration.
- Background processing.
- File and image storage.
- Monitoring.
- Testing.
- Deployment.

Prioritize reliability, security, maintainability, performance, free usage, and ease of setup.

Explain why each technology is selected.

Do not change the approved architecture without informing me and receiving approval for material changes.

## 8. External Services and Dependencies

Maintain an inventory of external services and dependencies.

For each dependency, document:

- Purpose.
- License.
- Cost.
- Free-tier restrictions.
- Data permissions.
- Security risks.
- Version.
- Compatibility.
- Maintenance status.
- Alternative or fallback.

Do not share user data with third-party services without appropriate authorization.

Prefer provider-neutral adapters so external services can be replaced without rewriting the entire application.

---

# PART III — GAMEPLAY AND SPECIAL CHESS LAWS

## 9. Core Chess Gameplay

Build a complete chess system with:

- Standard chessboard.
- Legal move validation.
- Piece movement.
- Captures.
- Check.
- Checkmate.
- Stalemate.
- Castling.
- En passant.
- Pawn promotion.
- Draw conditions.
- Resignation.
- Timeout.
- Move history.
- Chess clocks.
- Increment time controls.
- Match result calculation.

The server must be authoritative.

Never trust the client to determine whether a move is legal, whether a player has run out of time, whether a vote is valid, or whether a match has ended.

Both players must receive consistent and authoritative game states.

## 10. Special Chess Laws — Core Concept

The main distinguishing feature of this game is its Special Chess Laws system.

The game must combine traditional chess with temporary special rules that can modify gameplay.

Special laws may affect:

- Piece movement.
- Capture and combat.
- Individual piece abilities.
- Board conditions.
- Defensive mechanics.
- Offensive mechanics.
- Tactical opportunities.
- Win and draw conditions.
- Other creative gameplay mechanics.

Special laws must be real game logic, not merely visual effects.

## 11. Initial Library of 50 Special Laws

Design an initial pool of exactly 50 unique special laws.

Every law must contain:

- Unique ID.
- Vietnamese name.
- English name.
- Vietnamese description.
- English description.
- Category.
- Exact gameplay effect.
- Duration.
- Power level.
- Rarity.
- Eligibility conditions.
- Activation conditions.
- Compatibility rules.
- Conflict rules.
- Priority.
- Expiration behavior.
- Test cases.

Create a balanced variety of laws.

Include common, powerful, rare, and very rare laws.

Avoid laws that permanently break standard chess logic, create unavoidable unfairness, or make a match impossible to finish.

The system must support expanding the library to hundreds or thousands of laws.

## 12. Special Law Voting

After every 5 complete rounds, meaning 5 White moves and 5 Black moves, initiate a Special Law Voting phase.

Rules:

1. Pause the chessboard.
2. Pause both chess clocks.
3. Randomly select 4 eligible laws.
4. Display all 4 choices to both players.
5. Each player selects one law.
6. Display both players' votes publicly in real time.
7. Set a 15-second voting timer.
8. If a player does not vote before the timer expires, randomly assign one of the 4 options to that player.
9. The law with the most votes wins.
10. If votes are tied, randomly choose among the tied laws.
11. Display the winning law, its description, effects, and duration.
12. Resume the match after the result is resolved.

The server must validate and process votes.

Protect voting from manipulation, duplicate requests, forged requests, and timing exploits.

In AI mode, the AI must vote strategically according to its difficulty.

## 13. Special Law Selection and Reuse

Each law may initially be activated at most once per match.

Remove activated laws from the available pool.

When fewer than 4 unused laws remain:

- Refresh the pool using previously used laws.
- Exclude laws that are currently active.
- Shuffle the refreshed pool.
- Select 4 eligible laws.

Handle insufficient eligible candidates safely.

The selection system must not enter an infinite loop or deadlock.

## 14. Duration and Expiration

Each law has a predefined duration measured in complete rounds.

One complete round consists of one White move and one Black move.

After each completed round, decrease the remaining duration of active laws by one.

A newly activated law starts counting from the round after its voting phase resolves.

The round ending immediately before the vote does not count toward the new law's duration.

When duration reaches zero, the law expires automatically.

Display the remaining duration to both players.

## 15. Maximum Active Laws

A maximum of 4 special laws can be active simultaneously.

If 4 laws are already active when a voting phase should begin:

- Skip the vote.
- Continue normal gameplay.
- Check again after the next 5 complete rounds.
- Resume voting once fewer than 4 laws are active.

Never allow more than 4 active laws.

## 16. Law Interactions and Conflicts

Build a dedicated Law Interaction and Conflict Resolution Engine.

It must:

- Detect incompatible laws.
- Detect conflicting movement rules.
- Resolve overlapping effects.
- Define law priorities.
- Support compatible combinations.
- Prevent invalid board states.
- Prevent impossible moves or matches.
- Ensure deterministic results.
- Maintain identical states for both players.

Handle conflicts involving:

- Movement.
- Capture.
- Check.
- Checkmate.
- Stalemate.
- Castling.
- En passant.
- Promotion.
- Draw conditions.
- Other special mechanics.

Use predefined developer rules when conflicts cannot be safely resolved.

## 17. Fairness and Balance

All special laws apply equally to White and Black unless a law explicitly defines an asymmetric effect.

Evaluate:

- White and Black advantages.
- First-move advantage.
- Offensive and defensive balance.
- Law combinations.
- Match duration.
- Win and draw conditions.
- Potential exploits.
- Situations that make a match impossible to finish.

Rarity must affect appearance probability.

Administrators may adjust rarity weights.

Do not make powerful laws so common that they dominate matches or so rare that players practically never encounter them.

## 18. Standard Chess Rule Overrides

Standard chess rules remain the default.

A special law may explicitly override a standard rule while active.

When the law expires:

- Restore the default rule unless another active law overrides it.
- Recalculate the game state safely.
- Preserve event history.
- Prevent invalid transitions.

Special laws must handle king safety and all relevant chess conditions correctly.

## 19. Special Law Visuals and Audio

When a law is activated, show:

- Law name.
- Description.
- Gameplay effect.
- Duration.
- Current number of active laws.

Use a short transition, suitable effect animation, and sound.

Avoid unnecessarily long interruptions.

Show active laws and their remaining duration in an accessible game interface.

Support Vietnamese and English.

## 20. Admin Special Law Management

Create a dedicated Admin section for special laws.

Administrators can:

- Create laws.
- Edit laws.
- Enable or disable laws.
- Delete laws when safe.
- Adjust rarity weights.
- Adjust duration.
- Configure activation conditions.
- Configure interactions and priorities.
- Review usage statistics.
- Review balance reports.
- Test laws in a sandbox.

Only tested and Admin-approved laws enter the official pool.

Changes must apply to new matches only.

Each match must retain an immutable snapshot of the law configuration and version from its start.

## 21. Automated Law Testing

Build an automated framework for:

- Individual law testing.
- Law combinations.
- Conflict detection.
- Voting.
- Tie resolution.
- Duration.
- Expiration.
- Checkmate and stalemate.
- Legal move validation.
- Replay consistency.
- Reconnection.
- Result integrity.
- Fairness simulations.
- Regression testing.

Administrators must be able to test laws before approving them.

---

# PART IV — GAME MODES AND MATCHMAKING

## 22. Three Main Game Modes

Implement three game modes:

1. Play with Friends.
2. Random Matchmaking.
3. Play Against AI.

All three modes must support the core Special Chess Laws system.

## 23. Private Friend Rooms

Players can create private rooms and share room codes.

The host can configure:

- Initial time.
- Increment per move.
- Zero increment.
- White, Black, or random color assignment.

The opponent receives the opposite color.

Room codes must be secure and difficult to guess.

## 24. Random Matchmaking

Implement random matchmaking based on:

- Number of completed matches.
- Win/loss rate.
- Similar general ability.
- Availability.
- Block relationships.

Prioritize players with similar experience and performance.

If waiting too long, gradually widen the search range.

Randomize among suitable candidates.

Do not implement ELO, XP, levels, or a global leaderboard.

AI should choose sensible default time controls. Admin can adjust them.

## 25. AI Opponent

Support three difficulty levels:

### Easy
- Basic legal move selection.
- Simple tactical awareness.
- Basic use of special laws.

### Medium
- Attack and defense evaluation.
- Tactical awareness.
- Better use of special laws.

### Hard
- Deeper calculations.
- Strategic planning.
- Law interaction evaluation.
- More advanced voting decisions.

Use a suitable chess engine and custom-law processing.

The AI must understand active special laws rather than blindly using standard chess rules.

## 26. Chess Clocks

The host can set initial time and increment per move.

If a player runs out of time, that player immediately loses.

There is no additional grace period.

Both clocks pause during special-law voting.

Clock state must be server-authoritative.

Prevent clock manipulation through client requests or reconnect behavior.

## 27. Disconnect and Reconnection

If a player disconnects:

- The match continues.
- The chess clock continues.
- Reconnection is allowed while time remains.
- Restore the exact board, active laws, clocks, and match state.

If a player disconnects during voting:

- Voting continues.
- The 15-second timer continues.
- The player may reconnect and vote before timeout.
- Otherwise, automatic random voting applies.

If both players disconnect:

- Maintain the match for 1 minute.
- Keep the clock running.
- If neither reconnects within that period, cancel the match.
- Do not update win/loss/draw statistics.

Provide separate buttons:

**Resign**
- Immediately loses the match.

**Leave Room**
- Exits the current interface.
- Does not terminate the match.
- The clock continues.
- The player may rejoin while the match is unfinished.

## 28. Server Incidents

If a server incident interrupts a match:

- Attempt safe recovery.
- Restore valid match state if possible.
- Inform players.
- Preserve confirmed moves and votes.
- Avoid replaying unconfirmed actions.
- If recovery is impossible, offer cancellation rather than inventing a result.

If a match is cancelled due to an unrecoverable server incident, do not update win/loss/draw statistics.

Mark its history status as cancelled.

---

# PART V — ACCOUNT AND PLAYER PROFILE

## 29. Registration and Login

Use username and password authentication.

Do not require OAuth.

Email is optional during registration and can be linked later for verification or password recovery.

Implement:

- Secure password hashing.
- Login validation.
- Failed-login tracking.
- Configurable temporary lockout.
- Login security logs.
- Session management.
- Password changes.
- Account recovery.

Do not implement mandatory two-factor authentication.

## 30. Player Profile

Include:

- Username.
- Avatar.
- Wins.
- Losses.
- Draws.
- Match history.
- Online/offline status.

Allow users to control which profile information is public.

Allow users to configure who can see match history and online status.

Do not implement ELO, XP, levels, achievements, or a global leaderboard.

## 31. Avatar Management

Provide a built-in avatar library and image upload.

Users can replace avatars at any time.

Validate:

- File format.
- File size.
- Dimensions.
- File safety.
- Inappropriate content.

Administrators can moderate avatars.

Use a suitable free storage service.

Do not use insecure or unrestricted file uploads.

## 32. Account and Session Management

Provide secure device/session management.

Include:

- Active sessions.
- Remote logout.
- Unfamiliar device detection.
- Account recovery.
- Account deletion.
- Data export.
- Privacy controls.
- Account retention policies.

AI may determine implementation details, provided security and user control are preserved.

---

# PART VI — FRIENDS, BLOCKING, CHAT, AND SOCIAL FEATURES

## 33. Friends System

Implement:

- Search by username.
- Send friend requests.
- Receive requests.
- Accept or reject requests.
- Withdraw requests.
- Cancel expired or invalid requests.
- Friend list.
- Online/offline indicators.
- Room invitations.
- Realtime notifications.
- Unfriend.

AI may design request expiry, maximum friends, simultaneous requests, and edge-case behavior.

Administrators can configure appropriate limits.

## 34. Blocking System

A player can block another player.

Blocking must:

- Prevent private messages.
- Prevent friend requests.
- Prevent room invitations.
- Prevent matchmaking between the two accounts.
- Remove existing friendship.
- Cancel pending friend requests.
- Cancel pending room invitations.
- Hide each other's profiles.
- Prevent account search between them.
- Prevent spectating each other's matches.

If either player blocks the other, they must never be matched together.

If one player blocks the other while spectating, revoke spectator access immediately and display an appropriate notice.

Existing matches continue.

Blocking must not cancel an ongoing match.

Existing match history and Replay remain accessible, but blocked players must not be able to access each other's restricted profiles.

Unblocking does not automatically restore friendship.

A new friend request must be sent and accepted.

Blocking is private. Do not notify the blocked player.

Record relevant internal security and moderation events.

Users manage their own block lists.

Admin has full access; Moderator access depends on individually assigned permissions.

AI determines safe handling of blocked or deleted accounts.

## 35. Chat System

Provide:

- Private friend-to-friend chat.
- In-match chat.
- Realtime delivery.
- Stored message history.
- Text messages.
- Emojis.
- Image sharing.
- Timestamps.
- Sent/delivered/read status.
- Typing indicators.

Validate uploaded images and protect against malicious files.

## 36. Message Editing and Recall

Allow senders to edit messages within an Admin-configurable period.

Display an Edited label.

Keep edit history internally.

Admin can view edit history.

Moderator access requires explicit permission.

Allow message recall within an Admin-configurable period.

Display a recalled-message placeholder.

Hide the original recalled content from ordinary players.

Retain original content internally according to Admin-configurable retention rules.

Log sensitive access to recalled messages.

## 37. Chat Moderation

Admin can individually configure Moderator permissions to:

- View chat reports.
- Delete inappropriate messages.
- Warn users.
- Temporarily suspend chat.
- Manage match chat.
- Manage friend DMs.

Important actions must be recorded in Audit Logs.

Players report other players, not individual messages, through simple reporting interfaces.

When report counts reach an Admin-configured threshold, alert Admin/Moderator.

Do not automatically ban players based only on report volume.

## 38. Chat Retention

Friend DMs and Match Chat must have separate retention settings.

Admin can enable or disable automatic deletion and configure retention days independently.

Protect necessary moderation evidence.

---

# PART VII — REPORTS, APPEALS, AND MODERATION

## 39. Player Reports

Provide simple reporting from player profiles and match interfaces.

Include predefined reasons and optional explanations.

Protect reporter privacy.

Administrators and authorized Moderators can review reports.

## 40. Appeals

Users can appeal:

- Warnings.
- Temporary restrictions.
- Account bans.

An appeal can contain an explanation and evidence.

Only Admin can accept or reject appeals.

Moderators cannot make final appeal decisions.

Configure appeal deadlines and reminders.

Admin may extend deadlines.

Locked users may log in only to view their violation notice and submit an appeal.

They must not gain normal access until restrictions are resolved.

## 41. Moderation Actions

Admin configures chat restrictions by violation type.

Possible restrictions include:

- Disable all chat.
- Prevent sending messages.
- Allow reading old messages.
- Temporarily suspend selected communication features.

Moderators can perform only individually authorized actions.

Keep a complete audit trail.

---

# PART VIII — NOTIFICATIONS

## 42. Realtime Notifications

Support notifications for:

- Player turns.
- New special laws.
- Voting.
- Match results.
- Resignation.
- Disconnection.
- Reconnection.
- Room invitations.
- Friend requests.
- Admin messages.
- Other important game events.

AI determines suitable notification presentation, priorities, sounds, offline behavior, and optional Web Push implementation.

Do not create a notification inbox or notification read/unread history as a mandatory feature.

Keep notification behavior efficient and accessible.

---

# PART IX — SPECTATOR MODE

## 43. Spectator System

Implement a list of currently available matches.

Allow users to search and spectate matches according to privacy permissions.

Spectators can:

- View the board.
- Follow moves.
- View match progress.
- See special-law events.
- Follow the match in realtime or with a delay.

Spectators cannot intervene in gameplay.

## 44. Match Privacy

Support:

### Public
Anyone can spectate.

### Friends Only
Friends of either participant can spectate.

### Private
Only invited or explicitly authorized users can spectate.

## 45. Spectator Delay

Admin configures spectator delay.

AI recommends a sensible default.

The delay applies consistently to:

- Moves.
- Board state.
- Match events.
- Special-law activation.
- Other gameplay information.

Players continue seeing their actual match in real time.

## 46. Spectator Capacity and Restrictions

AI designs:

- Maximum viewers.
- Spectator chat rights.
- Voting history visibility.
- Analysis visibility.
- Spectator return behavior.

Avoid revealing strategic information that could help opponents.

A user may spectate only one match at a time.

Protect the live match from excessive spectator traffic.

---

# PART X — MATCH HISTORY, REPLAY, AND STATISTICS

## 47. Match History

Store:

- Players.
- Match result.
- Duration.
- Time control.
- All moves.
- All offered laws.
- Each player's votes.
- Voting outcomes.
- Law activation.
- Law expiration.
- Active law history.
- Relevant match events.

## 48. Replay

Provide full Replay controls:

- Next move.
- Previous move.
- Play.
- Pause.
- Resume.
- Playback speed.
- Seek to any move.
- Progress bar.
- Event timeline.

Show:

- Special-law voting.
- Voting results.
- Law activation.
- Law expiration.
- Active laws.
- Important game events.

Replay must reconstruct the exact historical match.

## 49. Post-Match Statistics

Show:

- Total moves.
- Thinking time per player.
- Captured pieces.
- Match duration.
- Special laws used.
- Law duration.
- Other relevant gameplay statistics.

Statistics must be calculated from authoritative match data.

---

# PART XI — POST-MATCH AI ANALYSIS

## 50. Analysis Architecture

Implement a hybrid chess-analysis system.

Use Stockfish for standard chess tactical calculations, extended by a custom Chess Rules Engine and Special Law Processor.

The analysis system must understand the exact historical laws active during each move.

Do not evaluate special-law matches as ordinary chess when the laws materially change legal moves or strategic evaluation.

## 51. Automatic and On-Demand Analysis

After every match:

- Automatically generate basic analysis.
- Allow players to request more advanced analysis.
- Save results.
- Allow both participants to view the analysis.

Players can delete their own Advanced or Deep analysis without deleting match history, Replay, or statistics.

Each player independently controls whether their analysis is shared on their public profile.

## 52. Analysis Levels

Support three levels:

### Basic
Automatic analysis after the match.

### Advanced
More detailed move evaluation and alternatives.

### Deep
More computationally intensive analysis and strategic exploration.

Use sensible default depth and time limits.

Admin can configure resource limits.

Players can select the Deep Analysis level.

## 53. Move Evaluation

Label moves using:

- Brilliant.
- Best.
- Excellent.
- Good.
- Inaccuracy.
- Mistake.
- Blunder.

Include a score from 0 to 100 and a short explanation.

Avoid misleading labels when the analysis engine cannot reliably evaluate a custom-law position.

## 54. Detailed Analysis Interface

Provide:

- Overview.
- Position evaluation graph.
- Interactive chessboard.
- Move-by-move analysis.
- Better alternatives.
- Strategic explanations.
- Law effects.
- Law combinations.
- What-if simulations.
- Actual move versus alternative comparison.

Do not include mandatory player-style profiling or training recommendations.

## 55. Special Law Analysis

Analyze:

- Individual law effects.
- Law combinations.
- Law conflicts.
- Strategic opportunities.
- Tactical opportunities.
- Moves affected by laws.
- Consequences of activation and expiration.

If Stockfish cannot understand a special-law position, use a custom evaluation method and clearly indicate uncertainty.

## 56. Background Processing

Analysis must run in the background.

Players can leave the page.

Display progress in realtime.

Allow cancellation.

Notify players when analysis completes.

Analysis may continue after logout, but notifications should be paused until the user logs in again.

## 57. Analysis Queue and Resource Management

Use FIFO as the default queue policy.

Admin can configure:

- Concurrent jobs.
- CPU and memory limits.
- Depth limits.
- Queue limits.
- Retry counts.
- Retry intervals.
- Resource allocation.

When overloaded:

- Protect live matches.
- Reduce analysis resources when appropriate.
- Preserve Basic Analysis.
- Queue Deep Analysis.
- Recover automatically when resources become available.

No paid service may be activated automatically.

If an optional external AI API is enabled:

- Admin must configure provider and API key.
- Admin sets a cost limit.
- Default operation should use local or free solutions.
- When the budget limit is reached, switch to the free solution.
- Notify Admin.
- Resume external API usage only after Admin explicitly adjusts the budget.

## 58. Analysis Storage

Store the latest result for each analysis level.

A new result replaces the previous result of the same type.

Lower-level analysis may be reused as input for higher-level analysis, but additional computation must be performed where necessary.

Admin configures automatic deletion retention.

Suggested presets:

- 7 days.
- 30 days.
- 90 days.
- 180 days.
- 365 days.

Admin may enter another number.

Use the same retention policy across analysis levels.

Do not require pre-deletion notifications.

Record deletion events.

Basic analysis is retained according to the configured retention policy.

Deep Analysis requires login and is available only to match participants.

---

# PART XII — UI/UX AND PLATFORM DESIGN

## 59. Visual Design

Use a professional commercial-game design.

Theme: **Dark Modern**.

Main colors:

- Black.
- Dark gray.
- Blue.
- Neutral modern tones.

Design a polished interface with:

- Professional dashboard.
- Player information.
- Custom backgrounds.
- Smooth transitions.
- Functional sections.
- Consistent typography.
- Clear navigation.
- Responsive layouts.

Avoid clutter and unnecessary decorative elements.

## 60. Home Dashboard

After login, show a professional dashboard containing:

- Player information.
- Avatar.
- Wins, losses, and draws.
- Recent match history.
- Play with Friends.
- Random Matchmaking.
- Play Against AI.
- Settings.
- Language selection.
- Relevant notifications.

Admin and Moderator interfaces must be separate from ordinary player interfaces.

## 61. Chessboard UI

Support:

- Piece movement animations.
- Capture effects.
- Check and checkmate indicators.
- Active law indicators.
- Legal move indicators.
- Move history.
- Player information.
- Chess clocks.
- Voting panel.

Make the interface readable and responsive.

## 62. Mobile-Specific UI

Do not merely shrink the desktop interface.

Create a dedicated mobile experience.

Optimize:

- Board.
- Chat.
- Dashboard.
- Menus.
- Player information.
- Chess clocks.
- Voting interface.
- Touch targets.

Support different screen sizes and orientations.

## 63. Mobile Chess Controls

Support:

1. Tap a piece, then tap the destination.
2. Drag and drop.

Show legal moves.

Prevent invalid moves.

Provide clear visual feedback.

## 64. Board Customization

Allow users to customize:

- Board colors.
- Piece styles.
- Themes.
- Move effects.
- Capture effects.
- Legal move indicators.
- Board sounds.

Save settings to the user account.

Customization must be cosmetic only and must not affect gameplay.

## 65. Board Orientation

Automatically orient the board according to player color by default.

Allow users to:

- Disable automatic orientation.
- Manually rotate the board by 180 degrees.

## 66. Internationalization

Support Vietnamese and English.

Translate:

- UI.
- Menus.
- Notifications.
- Special laws.
- Room interfaces.
- Match history.
- Tutorials.
- Admin interfaces.
- Help Center.
- Errors.

Players may use different languages during the same match.

Changing language must not affect match state.

Use a centralized localization system.

Detect missing translations.

Allow AI-assisted translations with Admin editing and approval.

## 67. Animation and Sound

Support animations for:

- Piece movement.
- Captures.
- Chess clocks.
- Active laws.
- Voting.
- Check.
- Checkmate.
- Game end.

Background music is available on home and lobby screens.

Support sounds for:

- Moves.
- Captures.
- Check.
- Checkmate.
- Game end.
- Voting.
- Law activation.

Provide separate volume controls for:

- Music.
- Effects.
- Notifications.

Allow muting.

Save audio settings to the account.

## 68. Tutorial System

Provide a complete tutorial for new players.

Explain:

- Registration and login.
- Dashboard.
- Room creation and joining.
- Matchmaking.
- AI games.
- Chess basics.
- Special-law voting.
- All 50 special laws.
- Law duration.
- Law combinations.
- Important game rules.

Users can revisit tutorials anytime.

Admin can create, edit, delete, and reorder tutorials through the Admin Dashboard without modifying source code.

---

# PART XIII — ACCESSIBILITY

## 69. Accessibility and Inclusive Gaming

Follow appropriate WCAG principles.

Support:

- Keyboard navigation.
- Screen readers.
- Visible focus indicators.
- Suitable color contrast.
- Text scaling.
- Reduced motion.
- Alternative text for images.
- Text alternatives for audio notifications.
- Accessible error messages.
- Accessible interactive controls.

For the chessboard, support alternative interactions beyond drag and drop.

Allow screen readers to identify:

- Piece names.
- Board coordinates.
- Legal moves.
- Current player.
- Check and checkmate.
- Active laws.
- Relevant match events.

Do not rely exclusively on colors to communicate information.

Provide icons and labels.

Allow users to customize board size, touch areas, layout, and effects.

Accessibility features must not create a gameplay advantage.

Test accessibility on multiple browsers, devices, and assistive technologies.

---

# PART XIV — ADMIN AND MODERATOR SYSTEM

## 70. Admin Dashboard

Create a separate comprehensive Admin Dashboard.

Admin has full authority over:

- Accounts.
- Matches.
- Special laws.
- Rooms.
- Chat moderation.
- Reports.
- Appeals.
- System settings.
- Maintenance.
- Tutorials.
- Versions.
- Backups.
- Logs.
- Security.
- Monitoring.
- Resource limits.

## 71. Moderator Permissions

Moderator permissions must be individually configurable.

Admin can enable or disable every available permission for each Moderator.

Examples:

- Room management.
- Account restrictions.
- Report management.
- Chat moderation.
- Avatar moderation.
- Community moderation.

Moderators must not receive full Admin privileges automatically.

Important actions must be logged.

## 72. Version Management

Provide:

- Version number.
- Version history.
- Changelog.
- Create, edit, and delete changelog entries.
- Notification enable/disable.
- Compatibility information.
- Deployment status.

## 73. Maintenance Management

Support two maintenance modes.

### Normal Maintenance
- Block new matches.
- Allow existing matches to continue.

### Full Maintenance
- Block login and gameplay as appropriate.

Admin can configure:

- Start time.
- End time.
- Notice content.
- Advance notification.
- Maintenance status.

## 74. Backup Management

Support:

- Automatic daily backup.
- Manual backup at any time.
- Backup listing.
- Backup download.
- Restore with explicit confirmation.
- Backup integrity verification.

Never overwrite important data without a verified recovery point.

## 75. System Logs

Record:

- Admin actions.
- Moderator actions.
- Successful logins.
- Failed logins.
- Errors.
- Server issues.
- Disconnects.
- Reconnects.
- Important match events.
- Configuration changes.
- Security events.

Logs must be protected against unauthorized modification and deletion.

Moderators cannot edit or delete system logs.

---

# PART XV — SECURITY AND ANTI-CHEAT

## 76. Server-Authoritative Architecture

All critical gameplay decisions must be validated server-side.

Protect:

- Legal moves.
- Chess clocks.
- Voting.
- Special-law effects.
- Match results.
- Replay.
- Match events.
- Player permissions.

Never trust client-side state for critical game decisions.

## 77. Anti-Cheat

Protect against:

- Forged moves.
- Illegal moves.
- Clock manipulation.
- Vote manipulation.
- Duplicate requests.
- Replay attacks.
- Event manipulation.
- Special-law exploits.
- Unauthorized state changes.

Detect suspicious behavior.

Preserve evidence.

Alert authorized administrators.

Require human review before applying major sanctions.

## 78. Anti-Bot

Implement protections against automated abuse.

Protect:

- Registration.
- Login.
- Chat.
- Invitations.
- Matchmaking.
- Public APIs.

Use:

- Rate limiting.
- Behavioral detection.
- Adaptive CAPTCHA where appropriate.
- Abuse monitoring.

Minimize false positives.

Prefer free solutions.

## 79. API Security

Protect APIs using:

- Authentication.
- Authorization.
- Ownership checks.
- Input validation.
- Rate limiting.
- Secure tokens.
- CSRF protection where applicable.
- XSS protection.
- SQL injection prevention.
- WebSocket security.
- API versioning.

Pay special attention to match, vote, clock, law, and Admin APIs.

## 80. Infrastructure Security

Implement:

- HTTPS/TLS.
- Secure secrets management.
- Least-privilege access.
- Database protection.
- Firewall rules.
- Server hardening.
- Service isolation.
- Security updates.
- Intrusion detection.
- Incident response.

Do not expose secrets in source code or logs.

## 81. Admin Account Protection

Protect privileged accounts with:

- Strong authentication.
- Session management.
- Device monitoring.
- Suspicious-login alerts.
- Least-privilege permissions.
- Secure recovery.
- Tamper-resistant audit records.

Do not create hidden accounts, secret backdoors, or undocumented administrative access.

## 82. Data Privacy

Implement privacy controls for:

- Profiles.
- Chat.
- Match history.
- Analysis.
- Reports.
- Uploaded images.
- Device information.
- Logs.

Support data export, deletion, retention, and anonymization where appropriate.

Preserve records that must legitimately remain for security, moderation, or match integrity.

Protect backups.

Do not sell or misuse user data.

---

# PART XVI — COMMUNITY PRIVACY AND SOCIAL SAFETY

## 83. Community Privacy

Players control who can view:

- Profiles.
- Online status.
- Match history.
- Public posts.
- Comments.
- Personal information.

Use safe default settings.

Protect sensitive information.

## 84. Community Safety

Provide:

- Blocking.
- Reporting.
- Spam detection.
- Scam detection.
- Harassment detection.
- Content moderation.
- Human review.
- Appeals.
- Evidence retention.

Protect the identity of reporters.

Admin and Moderator access must follow their assigned permissions.

Explain privacy and safety settings in Vietnamese and English.

---

# PART XVII — DEVELOPMENT ENVIRONMENTS AND RELEASE MANAGEMENT

## 85. Environment Isolation

Separate:

- Development.
- Testing.
- Staging.
- Production.

Isolate:

- Databases.
- Secrets.
- Accounts.
- Configuration.
- Permissions.
- Storage.

Use mock or anonymized data in development and testing.

Never copy sensitive production data without authorization and appropriate protection.

Do not expose debug endpoints, test accounts, or insecure configurations in Production.

## 86. CI/CD

Implement an appropriate free CI/CD workflow.

Include:

- Automated builds.
- Linting.
- Formatting.
- Type checking.
- Unit tests.
- Integration tests.
- Security checks.
- Regression tests.
- Deployment checks.

Require appropriate approval for Production deployments.

## 87. Release Management

Use versioned releases.

Provide:

- Version numbers.
- Changelogs.
- Compatibility notes.
- Deployment status.
- Rollback procedures.
- Health checks.

Use gradual deployment where appropriate.

Do not interrupt active matches unnecessarily.

If a critical security issue requires intervention, prioritize player safety and data integrity.

## 88. Feature Flags

Support Admin-controlled feature flags.

Allow:

- Enabling/disabling features.
- Environment-based configuration.
- Account or group targeting.
- Gradual rollout.
- Rollback.
- Audit logging.

Do not unexpectedly change active matches.

---

# PART XVIII — DATA ARCHITECTURE AND INTEGRITY

## 89. Match Data Architecture

Design a reliable match data system using:

- Ordered Event Logs.
- Snapshots.
- Versioned game state.
- Match metadata.
- Replay data.
- Immutable configuration snapshots.

Every confirmed match event must have a reliable order and unique identity.

Protect against:

- Duplicate events.
- Missing events.
- Out-of-order events.
- Lost updates.
- Race conditions.
- Conflicting state transitions.

## 90. Data Versioning

Version:

- Database schema.
- Game Engine.
- APIs.
- Special Laws.
- Configuration.
- Event Logs.
- Snapshots.
- Replay.

Historical matches must remain reproducible.

Use safe migrations.

Support backward compatibility and rollback.

Active matches must remain pinned to their original compatible rule and engine versions.

## 91. Data Corruption Detection and Recovery

Implement comprehensive data integrity monitoring.

Periodically inspect:

- Database records.
- Event Logs.
- Snapshots.
- Replay.
- Chess clocks.
- Votes.
- Special laws.
- Match results.

Detect:

- Missing records.
- Duplicate records.
- Incorrect event ordering.
- Broken references.
- Invalid values.
- Unauthorized changes.
- Inconsistent game states.

Automatically quarantine suspicious data.

Preserve evidence.

Determine the most trustworthy recovery source.

Reconcile Event Logs with Snapshots.

Reconstruct match state where possible.

Repair only data that can be verified.

If certainty is insufficient, send the issue to an Admin review queue.

Never guess or overwrite original data without justification.

Before recovery:

- Create a backup.
- Record an Audit Log.
- Explain the suspected cause.
- Verify the repaired state.
- Confirm that valid match results remain unchanged.

## 92. Match Data Lifecycle

Manage data from room creation to match completion, archival, retention, export, and deletion.

Preserve important match records, Replay, security evidence, and moderation records according to configured policies.

Optimize storage through compression, indexing, partitioning, and tiered storage where appropriate.

Do not delete critical records accidentally.

## 93. Backup and Disaster Recovery

Implement:

- Scheduled backups.
- Manual backups.
- Backup verification.
- Restore testing.
- Recovery procedures.
- Incident classification.
- RPO and RTO targets appropriate to the available free infrastructure.

Preserve confirmed moves, votes, clocks, and match events.

Never automatically switch to paid recovery infrastructure.

---

# PART XIX — CONCURRENCY AND REALTIME RELIABILITY

## 94. Concurrency Control

Protect against race conditions involving:

- Simultaneous moves.
- Voting.
- Chess clocks.
- Law activation.
- Law expiration.
- Match completion.
- Room management.
- Admin configuration.

Use appropriate transactions, version checks, locking, idempotency, and event ordering.

Prevent duplicate or lost actions.

## 95. Multi-Device Sessions

Synchronize:

- Profile.
- Friends.
- Messages.
- Settings.
- Match history.
- Notifications.

Support remote logout.

Detect suspicious session behavior.

Prevent multiple devices from simultaneously controlling the same active match.

Provide clear conflict handling.

## 96. Real-Time Reliability

Use an appropriate real-time communication architecture.

Guarantee:

- Ordered events.
- Authoritative state.
- Reconnection.
- Duplicate prevention.
- State synchronization.
- Reliable clock behavior.
- Voting integrity.
- Match recovery.

Perform network failure simulations.

Protect active matches from background analysis and spectator traffic.

---

# PART XX — MONITORING AND OPERATIONAL MANAGEMENT

## 97. Observability

Build monitoring for:

- CPU.
- RAM.
- Database.
- Storage.
- Bandwidth.
- API latency.
- WebSocket connections.
- Error rates.
- Match synchronization.
- Reconnection.
- Background jobs.
- Analysis queues.
- External service quotas.

Use free monitoring tools.

Include logs, metrics, traces, health checks, alerts, and root-cause investigation.

Do not expose sensitive user information in monitoring systems.

## 98. Free-Tier Resource Governance

Track usage and forecast capacity.

Use:

- Rate limits.
- Backpressure.
- Queue management.
- Circuit breakers.
- Resource quotas.
- Graceful degradation.

Prioritize live gameplay over:

- Deep Analysis.
- Nonessential background jobs.
- Heavy spectator processing.
- Noncritical community features.

Never automatically purchase additional resources or upgrade services.

## 99. Service-Level Monitoring

Define realistic SLI and SLO indicators for:

- Availability.
- Latency.
- Error rate.
- Game synchronization.
- Reconnection.
- Recovery.

Provide dashboards and alerts.

Explain the limitations of free-tier infrastructure.

Do not promise uptime or performance that the chosen hosting provider cannot support.

## 100. Autonomous Operations

The platform should support safe autonomous operations, including:

- Routine health checks.
- Monitoring.
- Scheduled backups.
- Error detection.
- Alerts.
- Routine maintenance.
- Safe recovery procedures.

Admin must retain control.

High-risk operations require approval.

The core game must continue functioning without an external AI service.

---

# PART XXI — HELP CENTER, FEEDBACK, AND COMMUNITY

## 101. Help Center

Create a bilingual Help Center containing:

- FAQ.
- Contextual help.
- Interactive tutorials.
- Smart search.
- Bug reports.
- Support requests.
- Service status.

Admin can edit and manage help content.

Prefer free tools and services.

## 102. Feedback System

Allow players to submit:

- Bug reports.
- Suggestions.
- Feature requests.
- General feedback.

Support:

- Categories.
- Votes.
- Status.
- Admin responses.
- Optional anonymous submission.
- Spam protection.
- Privacy controls.

## 103. Community Features

Provide community functionality for:

- Discussions.
- Chess strategies.
- Posts.
- Comments.
- Reporting.
- Moderation.

Ensure community features do not interfere with gameplay.

Use appropriate privacy and moderation policies.

---

# PART XXII — TOURNAMENTS AND COSMETIC CONTENT

## 104. Events and Tournaments

Provide an extensible tournament system.

Support:

- Registration.
- Participant management.
- Tournament formats.
- Brackets.
- Scheduling.
- Absence handling.
- Match results.
- Progress tracking.
- Admin management.

Do not introduce ELO, XP, or player levels.

## 105. Cosmetic Rewards

Support optional cosmetic rewards such as:

- Board themes.
- Piece designs.
- Avatars.
- Visual effects.

Allow Admin to manage available rewards and collections.

Cosmetic rewards must never provide gameplay advantages.

Do not implement paid transactions or purchases.

---

# PART XXIII — ASSET MANAGEMENT

## 106. Centralized Asset Management

Manage:

- Images.
- Avatars.
- Audio.
- Board themes.
- Piece designs.
- UI assets.
- Other visual resources.

Track versions, licenses, and sources.

Use optimization, compression, caching, and on-demand loading.

Use suitable free storage.

Provide fallback assets when resources fail to load.

Avoid unnecessary bandwidth consumption.

---

# PART XXIV — LEGAL, LICENSE, AND POLICY MANAGEMENT

## 107. Legal Documentation

Provide editable bilingual documents for:

- Terms of Service.
- Privacy Policy.
- Community Guidelines.
- Violation Policy.

Include:

- Version.
- Effective date.
- Change history.
- User consent evidence.
- Re-consent for material changes.

Admin can manage policy content.

## 108. Intellectual Property

Review licenses of all dependencies, assets, fonts, images, sounds, and other third-party resources.

Maintain attribution and license documentation.

Maintain a Software Bill of Materials where practical.

Never assume that a free resource is automatically permitted for commercial use.

---

# PART XXV — CODE QUALITY AND DOCUMENTATION

## 109. Code Quality

Enforce:

- Consistent coding standards.
- Modular architecture.
- Type safety where appropriate.
- Linting.
- Formatting.
- Dependency checks.
- Automated testing.
- Code review.
- Security review.
- Performance review.

Avoid unnecessary complexity and duplicated logic.

Do not use mock data as evidence of completed backend functionality.

## 110. Documentation Hub

Maintain versioned documentation for:

- SRS.
- Architecture.
- Database.
- APIs.
- Game Engine.
- Special Laws.
- Real-time communication.
- Security.
- Testing.
- Deployment.
- Monitoring.
- Incident management.
- Backup and recovery.
- Development environment.
- Maintenance.
- Handover.

Link documentation to relevant source code and tests.

Detect outdated documentation where possible.

## 111. Issue and Task Management

Track:

- Bugs.
- Features.
- Tasks.
- Security issues.
- Dependencies.
- Priorities.
- Severity.
- Status.
- Owners.
- Deadlines.
- Evidence.

Preserve project backlog and progress across development sessions.

## 112. Development Progress Reporting

Every progress report must distinguish:

- UI implemented.
- Frontend logic implemented.
- Backend implemented.
- Database integrated.
- Real-time behavior implemented.
- Automated tests passed.
- Manually tested.
- Deployed.
- User accepted.

Provide links or references to actual source files, commits, tests, and evidence where available.

Never fabricate progress, test results, implementation status, or deployment status.

---

# PART XXVI — TESTING AND QUALITY ASSURANCE

## 113. Testing Strategy

Create a comprehensive test strategy.

Include:

- Unit testing.
- Integration testing.
- End-to-end testing.
- API testing.
- Database testing.
- Real-time testing.
- Security testing.
- Accessibility testing.
- Performance testing.
- Load testing.
- Stress testing.
- Regression testing.
- Compatibility testing.
- Recovery testing.

## 114. Reproducible Testing

Use reproducible test environments.

Record:

- Test data.
- Configuration.
- Versions.
- Random seeds where relevant.
- Logs.
- Results.
- Failure evidence.

Do not claim a test passed without actual execution.

## 115. Browser and Device Compatibility

Test appropriate combinations of:

- Chrome.
- Edge.
- Firefox.
- Safari.
- Desktop.
- Laptop.
- Tablet.
- Mobile.
- iOS.
- Android.

Test:

- Responsive layout.
- Touch controls.
- Screen orientation.
- WebSocket connectivity.
- Audio.
- Performance.
- Accessibility.

Document unsupported combinations and limitations.

## 116. UX Quality Assurance

Evaluate the complete player journey:

- Registration.
- Login.
- Dashboard.
- Matchmaking.
- Room creation.
- Chess gameplay.
- Voting.
- Chat.
- Replay.
- AI analysis.
- Account management.

Test for:

- Confusing interactions.
- Unclear statuses.
- Excessive steps.
- Navigation errors.
- Visual inconsistencies.
- Latency.
- Accessibility issues.
- Mobile usability.

Use usability testing, interaction testing, and visual regression testing.

Collect voluntary user feedback.

Classify issues by severity and track improvements.

Do not make significant changes to an approved design without informing me and obtaining approval when functionality or user experience would materially change.

## 117. Final Acceptance

Before declaring the project complete:

- Verify every requirement against the RTM.
- Run the full test suite.
- Test special laws and combinations.
- Test multiplayer synchronization.
- Test reconnect and recovery.
- Test Replay consistency.
- Test analysis accuracy.
- Test security.
- Test data integrity.
- Test browser compatibility.
- Test performance.
- Verify documentation.
- Verify backup and restore.

Provide an evidence-based acceptance report.

Clearly list:

- Completed features.
- Partially completed features.
- Untested features.
- Undeployed features.
- Known defects.
- Free-tier limitations.
- Remaining risks.

Do not claim that unimplemented or untested functionality is complete.

Final acceptance belongs to me.

---

# PART XXVII — HANDOVER AND LONG-TERM MAINTENANCE

## 118. Complete Project Handover

Provide a complete handover package for another developer or AI assistant.

Include:

- Full source code.
- Repository structure.
- Installation instructions.
- Environment setup.
- Architecture documentation.
- Database schema.
- Migration scripts.
- API documentation.
- Special Law specifications.
- Deployment instructions.
- Security documentation.
- Testing instructions.
- Backup and restore procedures.
- Incident response procedures.
- Current project status.
- Known issues.
- Remaining backlog.
- Architecture decisions.
- Dependency inventory.
- License documentation.

The project must not depend on the original AI conversation to be understood or maintained.

## 119. Long-Term Sustainability

Monitor:

- Dependency updates.
- Security vulnerabilities.
- Technology lifecycle.
- Hosting limitations.
- Database compatibility.
- Browser changes.
- API deprecations.

Propose upgrades or replacements when necessary.

Explain migration risks and costs.

Never make major changes without approval.

Preserve historical matches and compatibility.

## 120. AI Independence

The finished game must operate without depending on the AI development assistant or an external AI provider.

Core functionality must remain available even if:

- AI APIs are unavailable.
- Analysis services fail.
- External AI quotas are exhausted.
- Development assistance is no longer available.

Use AI as an optional enhancement, not a critical gameplay dependency.

---

# FINAL EXECUTION INSTRUCTIONS

## 121. First Actions

Do not immediately generate a large amount of code.

Start by:

1. Analyzing the entire specification.
2. Creating the complete SRS.
3. Creating the Requirements Traceability Matrix.
4. Identifying dependencies and conflicts.
5. Proposing the architecture.
6. Recommending a free technology stack.
7. Designing the database.
8. Designing the Game Engine.
9. Designing the Special Law Engine.
10. Designing the real-time architecture.
11. Designing security and data recovery.
12. Creating development milestones.
13. Providing realistic free-tier limitations.

Present these documents and recommendations for my review.

Wait for approval of major architecture and technology decisions before substantial implementation.

## 122. Implementation Rules

During implementation:

- Follow the approved architecture.
- Preserve all requirements.
- Build actual working functionality.
- Test each milestone.
- Maintain documentation.
- Keep the repository organized.
- Avoid unnecessary dependencies.
- Protect user data.
- Never introduce paid services without permission.
- Never silently remove functionality.
- Never claim completion without evidence.

If a requirement cannot be implemented exactly, explain why and propose alternatives.

## 123. Final Objective

Deliver a complete, professional, secure, responsive, bilingual online chess game with:

- Fully functional traditional chess.
- 50 initial Special Chess Laws.
- Dynamic law voting.
- Four-law maximum active capacity.
- Law interaction and conflict resolution.
- Three game modes.
- Multiplayer realtime gameplay.
- AI opponents.
- Friends and blocking.
- Private and match chat.
- Moderation and appeals.
- Spectator Mode.
- Match history and exact Replay.
- Stockfish-based hybrid AI analysis.
- Admin and Moderator dashboards.
- Accessibility support.
- Security and anti-cheat.
- Backup and disaster recovery.
- Monitoring and resource governance.
- Documentation and project continuity.
- Free-only deployment options.
- Complete ownership and handover.

**The most important principle: build a real, fully integrated, testable, maintainable product. Do not substitute mockups, static interfaces, fake data, or simulated functionality for actual implementation.**

The result must be a system that can be installed, run, tested, maintained, migrated, and independently operated by its owner.