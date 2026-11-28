---
status: approved
---

# Design brief: Pandang (default name)

## The one spatial moment
I'm standing in my living room, where I'd present, about two to three metres from my sofa and chairs, talking through my hackathon demo pitch out loud, hands free. Instead of a blank wall I see a small audience of simple, warm, low-poly listeners. When I look at one for about 1.5 seconds they catch my eye, light up warm and nod; the ones I haven't looked at in a while slowly cool and fade, with a single soft chime from where they sit, so I notice I'm ignoring that side of the room.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free, and reacts to where you're looking (head direction).
- Why it's better than the phone or laptop version: a screen puts the audience in one rectangle in front of you, so you'd stare at one spot again. Here the audience is spread around the room at real scale, so you have to turn your head left and right like with a real small audience, while your hands stay free to talk and gesture.

## Product or overlay
- Type: product. The virtual audience is the experience.
- What the real version would sense: my real sofa and chairs, so listeners sit on my furniture. Where I'm looking (head direction) is read directly; no recognition needed for that.
- Stand-in for the preview: when I press Start, six plain cushion-block seats appear in a gentle arc in front of me. In the preview that arc stands in for my real sofa and chairs; on the glasses it would sit where my furniture is.

## Where things live
- Where the user is looking during the main task: out at the audience arc, turning left and right across it; briefly down at the button in the middle to start, end, or restart.
- Audience arc: six seats in a gentle arc about 2.5 m in front of me, spread across roughly 120 degrees, centred on the direction I'm facing at start, fixed in the room.
- Seats: plain cushion blocks at sofa height (about 45 cm seat height (default)), about 60 cm wide (default), one listener per seat.
- Listeners: simple, warm, low-poly figures, seated, at real human scale (about 80 cm from seat to top of head (default)).
- Coverage number (debrief only): one big number floating above the centre of the arc, readable from 2.5 m (about 40 cm tall digits (default)).
- Button: one button about 1 m in front of me, a little below eye level, roughly chest height, at the centre of the arc, fixed in the room. Big, about the size of a large book (about 30 x 22 cm (default)), short label, clear press highlight. Never covers a listener's face.

## Hands and input
- Start, End, Rehearse again: one button that changes its label (Start → End → Rehearse again), pressed with a pinch (mouse click in the preview).
- Looking at a listener: head direction held on a listener for 1.5 seconds. "On a listener" means the view centre is within about 10 degrees of them (default). Looking away before 1.5 seconds does nothing.
- Targets are big and highlight when aimed at.
- Voice: none. Speech is only the user rehearsing; the Lens doesn't listen.

## When things show
- Seats and listeners: appear when I press Start; stay through the run and the debrief.
- Listener warm state: lights up warm and nods after a 1.5-second look; stays warm while recently looked at.
- Listener cooling: starts to cool 8 seconds after I last looked at them; fully faded at 15 seconds. A faded listener stays faintly visible (about 30% (default)) so I can still find them. Cooling and fading use pale, light colours, never black or near-black, because the display is additive.
- Win back: the same 1.5-second look warms a faded or cooling listener again with a small nod. Same rule as the first contact.
- Button: dimmed during the run so it doesn't pull my eyes; brightens again when the debrief appears.
- Debrief (after End): the audience stays in place. Each listener keeps a glow showing how much of the talk they spent warm, bright for the ones I kept with me and dim for the ones I lost. One big coverage number floats above the arc: the average share of the talk my listeners stayed warm. 70% or more is a pass and the whole audience gives a small round of applause. Below 70%, the dim seats pulse once. No other text.
- Rehearse again: clears the glows and starts a fresh run.
- If something needs attention out of view: when a listener becomes fully faded (15 s), it chimes exactly once, as spatial sound from its seat. Not repeated, so it nudges without nagging.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Click Start: six listeners appear on cushion seats in an arc about 2.5 m in front of me, spread across about 120 degrees, and the button changes to End.
2. Point the view at one listener and hold it there for 1.5 seconds: that listener turns warm and nods. Look away after less than 1.5 seconds and nothing happens.
3. Leave one listener out of view: it starts to cool at 8 seconds, is fully faded at 15 seconds, and chimes exactly once from its seat. Looking at it again for 1.5 seconds warms it back up with a nod.
4. Click End: the run stops, each listener shows a glow matching how long it stayed warm, and one big coverage number appears above the arc. Keeping all six warm gives 70% or more, the applause plays, and the button says Rehearse again.
5. Ignore one side of the room for a whole run: coverage lands below 70%, the dim seats pulse once, and clicking Rehearse again clears the glows and starts a fresh run.

## Out of scope
- Finding or seating listeners on my real furniture (the arc is the stand-in).
- Listening to or analysing my speech: words, pace, filler words, timing, slides.
- Recording audio or video of the rehearsal.
- Saving results between sessions or tracking progress over time.
- Real people in the audience or sharing the Lens with anyone.

## Risks and open questions
- Feel unproven: whether 1.5 seconds of head direction feels natural while actually talking, with real head movement on real glasses. The preview only uses the mouse-driven view.
- Feel unproven: the listeners sit at 2.5 m, past the display's sharpest focus (about 1 m). Fine for figures that only need to read as people; how the coverage number reads at that distance on real glasses is unknown.
- The glasses show only about 32 degrees across, so with a 120-degree arc only one or two listeners are in view at once. This is intentional: it makes the user turn their head.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
