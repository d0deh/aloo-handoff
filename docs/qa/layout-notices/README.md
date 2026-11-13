# Nonblocking notices

The interim deployed review showed speaking-limit and empty-turn notices covering captions. They now occupy the same reserved grid row as a paused notice in both layouts. A large listener reply uses the remaining row; Auto fills the control row when no manual fallback is present. Existing messages, actions and audio behavior are unchanged.

Eight fixture-only browser regressions passed: Hold/Auto, both layouts,320portrait/844landscape. They measure notice/caption intersections, complete short captions,72px talk and48px toolbar targets, plus the Auto row width. These are local development captures; the final production gate and deployed matrix establish the release state.
