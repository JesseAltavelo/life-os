# Games: design notes (built 1 Dec 2026)

Code: games.js (loaded before app.js). Lifter art: img/lifter.png plus img/lifter-mask.png (muscle ids from Jesse's outlines, red channel = id x 16, alpha = body).

Three separate games. Game 1 (focus flights) is done and stays as it is.
Style for games 2 and 3: full 16-bit pixel art (draw on a small canvas, scale up with pixelated rendering).
Gym room: isometric 3D view drawn in 2D pixels (pixel-stair edges, floor plus two back walls, no roof). Trek scenes: 2D side view.

## Game 2: Gym
- Lifter: hand-built pixel man (148 x 132 grid) chosen by Jesse on 1 Dec: V-taper about 2:1 shoulders to waist (front view), thigh gap, knees, tapered calves. Picture plus mask in img/ no longer used.
- Muscles (14): chest, shoulders, rear shoulders, biceps, triceps, forearms, abs, quads, traps, lats, lower back, glutes, hamstrings, calves. No upper back: that area counts as traps.
- Muscle colour = rank: Untrained, Beginner, Novice, Intermediate, Advanced, Elite.
  Ranks from Strength Level standards (Beginner stronger than 5% of lifters, Novice 20%, Intermediate 50%, Advanced 80%, Elite 95%).
  Check every exercise standard against the source before building.
- Levels: each level = +1% estimated 1RM (Epley). One extra rep at the same weight is about +3%, so about 3 levels.
  About 140 levels from Beginner to Elite. Matches real progress: level-ups every week or two per muscle.
- Tap a muscle or the man: stats for all muscles (level, rank, best lift, next level target, exercises).
- Workout templates: keep Jesse's current templates. Add muscle groups per exercise (one or more), pre-filled from the name, editable.
- Coins only from workouts: a set counts only if the full rest time passed since the previous set (first set always counts).
  Skipped sets or exercises are fine, just fewer coins. Extra coins for PRs and level-ups. Timed workouts: coins per minute not skipped.
  Save the tick time per set from now on. Past workouts: one-time starting balance.
- Pixel gym room: isometric view, floor and two back walls, no roof, location behind it.
  About 13 locations in order (garage, city rooftop, beach, forest cabin, desert, mountain top, arctic, volcano, under the sea, moon base, space station, Mars, deep space).
  Walls and floor upgradable. Machines from basic to high tech (O2 chamber, cryo pod, VR bike, robot spotter, hologram coach ...).
- Collect: PR medals, volume trophies (no end), random gym items after workouts.

## Game 3: Trek
- Steps only for now. Real distance: steps x stride (about 0.75 m). 10,000 steps = about 7.5 km.
- About 30 real trails in order, short to long, then the World Walk.
- Pixel side-scrolling scene per trail that looks like the real place, stage flags, pixel postcards per stage, souvenir per trail.
- Walker level, streak, km milestones. No building.
- Water and diet may join later. Fitbit steps later through Apple Health.
