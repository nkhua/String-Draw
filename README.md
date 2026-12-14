# String Draw

A desktop cable plotter for an Elegoo Uno R3, four MG996R servos and an old pencil. A local language model proposes vector strokes. A deterministic planner fits them to the paper, previews the motion and checks per-servo travel before the operator enables the machine.

**Prototype status** · The centred 8 × 8 inch paper measures 203.2 × 203.2 mm. Physical accuracy, tension, supply capacity and actual travel still need bench measurements. The monitor shows calculated targets. There are no position or tension sensors on the carriage.

## Try it on Windows

Double-click **Start String Draw.cmd** or run `node server.js` from this folder and visit [the studio](http://127.0.0.1:4178/). Node.js 22+ is the only runtime needed for simulation. No npm dependencies or install step. The server listens only on 127.0.0.1. Ctrl+C stops it in the launching console.

1. Pick **Heart** and click **Simulate**. Drag the timeline and watch how the four cable lengths change. Playback speed affects the preview alone.
2. Try **Freehand**, drag inside the square, then choose **Done**. Starting a new drawing replaces the current preview. Save it with **Export → Project JSON** first. The same menu imports projects and exports SVG or sampled motion CSV.
3. For local AI, run Ollama with the already installed `qwen2.5vl:3b` model. Try “a simple sailboat with two triangular sails”. Set `STRING_DRAW_MODEL` before starting the server to use another installed local model with structured output support. The app never pulls models or packages.
4. Review the result. A small model can omit details or misplace objects. The model chooses, sizes and positions vector motifs or specifies polylines, ellipses and quadratic curves. Text from the model is never executed. [Ollama structured output reference](https://docs.ollama.com/capabilities/structured-outputs).
5. **Setup → Test square** previews a 20 mm square at 3 mm/s, reduced automatically if necessary. The normal target is 40 × 40 mm. Use **Zoom** for drawing detail, **Box** to see the arms and **Full paper** for a preview only. Geometry edits are saved to the current browser when applied. Calibration stays in memory for the current page only.

## Single-servo USB rotation test

Use [RotationTest.ino](firmware/RotationTest/RotationTest.ino) for this bench test only. Read the power and common-ground instructions below first. Connect one unloaded servo on D3 with the string and arm extension removed. Leave D2 open. Upload this sketch once with Arduino IDE, close Serial Monitor and keep the USB data cable attached.

In desktop Chrome or Edge, open the studio and select **Test rotation · D3 → Connect Uno**. Select the USB port and wait for the ready message. **Start test** sends a single ROTATE command. The Uno holds 1500, 1700, 1500, 1300 and 1500 µs for 1, 3, 1, 3 and 1 seconds. A positional servo should settle at each target. A continuous unit should spin throughout the two off-centre intervals in opposite directions. If nothing moves, the result is inconclusive.

Use **Check continuous rotation** first. **Full pulse sweep** sends SWEEP and ramps from 1500 to 2000 to 1000 and back to 1500 µs over nine seconds including neutral holds. The default step is 5 µs per 20 ms. This tests the configured range. It cannot command one exact revolution. Stop immediately on binding or strain. Do not widen the limits to force rotation.

Stop or closing the dialog ends the test. Signals also stop after 750 ms without a poll. Disconnect power if needed. Upload StringDraw.ino again for the four-servo plotter and its D2 enable jumper.

## Four-servo bench tests

These standalone sketches exercise all four signal pins (A–D on D3, D5, D6 and D9) before the plotter mechanism is attached. Use the external servo supply and common ground described below. Remove the strings and arms, secure the servos, and keep the power cutoff within reach. Upload one sketch at a time; neither is the plotter firmware.

- [FourServoTest.ino](firmware/FourServoTest/FourServoTest.ino) uses a D2-to-GND jumper as its enable switch. With D2 open, it sends no servo signals. Fit the jumper to run one sequence: 1500, 1700, 1500, 1300 and 1500 µs, held for 1, 3, 1, 3 and 1 seconds. Removing the jumper stops the sequence and releases the outputs. Open D2 before fitting it again to repeat.
- [FourServoUsbTest.ino](firmware/FourServoUsbTest/FourServoUsbTest.ino) is controlled through a serial terminal at 115200 baud. D2 is unused. Send a single character: `?` identifies the sketch as `FOUR1`; `G` cycles the same five pulses; `N` holds neutral; `L` ramps all four toward 1300 µs; `R` and `T` ramp alternating servos in opposite directions; `S` releases the outputs. Send `K` at least every 750 ms while a test runs, or the watchdog releases them. Send `S` before changing modes. A serial terminal that cannot send repeated `K` commands is unsuitable for sustained tests.

The pulse directions are electrical references, not proof that all four horns rotate in the intended physical direction. Check each mounted servo individually before attaching strings. Re-upload [StringDraw.ino](firmware/StringDraw/StringDraw.ino) for plotter operation; its D2 interlock and command protocol differ from these bench sketches.

## The photographed box

<img src="docs/images/prototype-servo-layout.jpg" alt="Top-down photo of the String Draw prototype with four corner servos, a pencil, strings, and unattached wooden arms" width="360">
<img src="docs/images/prototype-bench-setup.jpg" alt="Wider bench photo showing the Arduino Uno and breadboard next to the String Draw box" width="360">

Prototype during bench testing, before the wooden arms and strings were fitted.

Use the inside top-left corner as (0, 0), with X right and Y down in millimetres. The box is assumed to measure 8 × 12.5 inches **inside**. The centred 8 × 8 inch sheet fills the width, starting 2.25 inches (57.15 mm) below the top and ending 2.25 inches above the bottom. Home is (101.6, 158.75).

The bottom-left shaft centre is about **10 mm right of the left wall and 15 mm above the bottom wall**. Mirror these offsets at the other corners. The gold shaft centres are 183.2 mm apart horizontally and 287.5 mm vertically.

| Shaft | X (mm) | Y (mm) |
|---|---:|---:|
| A · top left | 10 | 15 |
| B · top right | 193.2 | 15 |
| C · bottom right | 193.2 | 302.5 |
| D · bottom left | 10 | 302.5 |

## Direct-tie arms

<img src="docs/images/prototype-direct-tie-arms.jpg" alt="Assembled String Draw prototype with four wooden servo arms, strings tied to the pen, and the Arduino Uno beside the box" width="480">

The assembled prototype shows how the strings run from the wooden arm tips to the pen over graph paper.

Use the [arm diagram](templates/arm-layout.png) and [box layout](templates/guides.svg). The older drum template is obsolete for this setup.

1. Secure each upright servo to rigid backing. Attach an extension with its string hole **50 mm from the shaft centre**. Secure against twisting. Allow clearance above the rim throughout the full motion, including strings and fasteners.
2. With strings disconnected, mark each neutral at 1500 µs. With power off, mount A pointing 32.51° above horizontal toward the right. Its hole is 42.17 mm right and 26.87 mm up from the shaft. Mirror left to right for B and top to bottom for C and D. The two upper arms point up and inward, the two lower arms down and inward. Check that the holes match the intended coordinates at neutral.
3. Tie each string directly from the moving hole to a small common collar at the pencil axis. Avoid pulleys, fixed guides or wrapping. The nominal taut span is **177.64 mm** with the collar centred and level with the holes. Leave extra material for knots. Adjust tension gently and equally with power off. Keep the carriage light, sliding smoothly and upright. Lifting the pencil between strokes is manual.
4. Setup takes shaft spacing, arm radius, total angular sweep, speed and square side in mm. Green dashes mark the estimated limit. The 40 mm square is the default. A Test square is 20 mm or less. Full paper can exceed reach. The simulator hides impossible arms and CSV leaves their angle blank. Hardware runs outside the estimate are blocked. Imported version 1 and 2 projects keep artwork scale and use the new arm geometry. Check the preview and recalibrate.

### Motion model

The solver reflects each shaft into A's frame. Let r be the arm radius, v the shaft-to-home vector and u the shaft-to-target vector. The neutral angle is atan2(vy, vx) − π/2. The fixed-length string has length L = hypot(|v|, r). The arm tip must lie on both the shaft circle of radius r and the pencil circle of radius L. The chosen solution is atan2(uy, ux) − acos((|u|² + r² − L²) / (2 r |u|)). Reflect back and subtract neutral, reversing the sign on B and D. Clockwise angles are positive in top view.

The centred square is limited by the continuous solution branch, clearance between tips and target, and 90% of each half-sweep. With a 90° total sweep the model allows ±40.5° and predicts a 44.9 mm square limit. The requested 40 mm square needs up to 34.60° from neutral. Actual travel is checked again against signed calibration at every commanded sample. This is a geometry estimate, not measured accuracy or proof of tension.

## Electronics and commissioning

**Do not power four servos from USB, the Uno 5 V pin, a small kit breadboard regulator or a rectangular 9 V battery.** Use a separate regulated supply within the voltage rating of the exact servos, sized for their combined peak current, with appropriately rated wiring, distribution, overcurrent protection and a reachable power cutoff. Check the servo labels and supply ratings before connecting anything. Use the Uno's USB connection for logic. Join the grounds. Keep servo positive separate from the Uno supply. See [Arduino's servo power guide](https://docs.arduino.cc/learn/electronics/servo-motors/).

| Connection | Destination |
|---|---|
| A, B, C, D signal wires in clockwise order | Uno D3, D5, D6, D9 |
| Servo positives | External servo supply positive through the protected distribution |
| Servo grounds | External supply negative with a common connection to Uno GND |
| Enable jumper | Uno D2 to GND, removable |
| Uno USB | Computer |

1. With servo power off and D2 open, use Arduino IDE with the **Arduino Uno** target and the Servo library. Open [StringDraw.ino](firmware/StringDraw/StringDraw.ino) and upload. Close Serial Monitor. Open the studio in desktop Chrome or Edge for [Web Serial](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API).
2. Start with one servo, no attached carriage and no tension. Check its pinout and that it is a positional model. A continuous-rotation unit cannot use this control scheme. Secure the mechanism. With everything clear, install the enable jumper and turn on the separate supply. **Uno control → Bench calibration → Centre selected** connects, then **Enable selected** commands 1500 µs. Stop if it spins continuously, buzzes hard, binds, heats up or the board resets.
3. Keep strings detached. Use a protractor to measure each horn's rotation from 1500 µs at the two selected pulses, viewed from above. Enter signed degrees, positive clockwise and negative counterclockwise. Return to neutral before Stop. Start with the narrowest verified range. Only use wider settings if the servos can move freely through them. Changing the range clears all readings.
4. Record both angles per servo. Use the smallest repeatable symmetric sweep among the four in Setup. The app interpolates separately on each side of neutral. It rejects same-sign readings, excessive steps and commands that leave less than a 10% reserve. Verify that all arms return to their mirrored positions before attaching strings.
5. With power off, attach lines at neutral with the pencil fixed at home. Check clearance, release the fixture and keep the pencil raised. Choose Test square and run the first loop above the page. Check for slack or binding and disconnect power if anything strains. Then test on paper before moving to 40 mm.
6. **Stop** ends streaming. Removing D2's jumper disables the signal outputs. The firmware also drops signals on malformed commands or a 750 ms communication lapse. These mechanisms cannot disconnect electrical power. Cut the external supply if motion is abnormal. Never adjust or untangle a powered mechanism. Re-centre before each restart.

### Watch a hardware run in the studio

Generate a drawing or select an example, then use **Uno control → Check & connect → Enable four** with your measured calibration. The live controls appear beside the plot preview. Use **Move to start**, then follow the pencil prompts there. The pale outline shows the planned artwork. The pencil, arms and timeline follow each movement the Uno accepts, and the dark trace grows only during pencil-down moves. Stop or a communication error leaves the last acknowledged position and partial trace on screen. The preview tracks commanded targets, so use the actual mechanism to judge where the pencil went.

## Engineering notes and verification

- `ai.js` calls the local model. `public/art.js` decodes a restricted drawing language. `public/motion.js` validates, scales and samples geometry, including pencil-up travel back to centre. `public/serial.js` checks the entire stream before connection and requires a separate operator enable. No unattended start.
- The Uno receives LF-terminated ASCII at 115200 baud. `SD?` releases and identifies the board as `SD1`. `ARM` centres all channels. `TEST A` centres A alone. `M 1500 1500 1500 1500` carries absolute microseconds. `HOLD` refreshes the watchdog. `STOP` releases. The sketch checks 1000–2000 µs, steps ≤10 µs and at least 18 ms between moves. Browser streaming waits 22 ms plus acknowledgement per frame. Hardware time includes communication, rounding and manual lifts. Simulation time and CSV use ideal constant speed.
- The planner assumes a point carrier, equal arm radii and straight taut strings. Servo backlash, mounting error, friction, stretch and pencil drag are unmodelled. The firmware acknowledges commands only. It cannot confirm that the pencil reached a target.
- Run `node --test tests/motion.test.js` for geometry, calibration, model validation and HTTP tests. Run `node tests/local-ai.js` separately for two live local prompts. The latter prints the model's chosen geometry for inspection.
- With a C++17 compiler, run `g++ -std=c++17 -Itests tests/firmware.cpp -o firmware-test.exe` and `.\firmware-test.exe`. The harness compiles the actual sketch against simulated pins, serial input and time. For a board build use `arduino-cli compile --fqbn arduino:avr:uno firmware/StringDraw` with Servo available, or pass `--library` with its installed folder. No hardware is required for compilation.
- The bench sketches have matching host tests: compile and run `tests/four-servo-button.cpp` and `tests/four-servo-usb.cpp` the same way. They check the jumper sequence, serial commands, pulse targets and USB watchdog. Physical direction and current draw still require a powered bench check.

## Portfolio evidence

Film the prompt, preview, manual enable, real drawing and ruler in one sequence. For a repeatable comparison, draw the test square five times on separate sheets. Log requested size, horizontal and vertical measurements, closure gap between the first and last mark, and elapsed time in [measurements.csv](measurements.csv). Report the mean absolute side error across all measured sides and the largest closure gap. Repeat after improving the guide or tension arrangement. Keep the failed trials.

A résumé description supported by the current software work is “Developed a local AI drawing pipeline and four-cable inverse-kinematics simulator with calibrated servo commands, an Arduino Uno firmware interlock and automated motion tests.” Add physical dimensions, accuracy and repeatability after measuring the built machine.
