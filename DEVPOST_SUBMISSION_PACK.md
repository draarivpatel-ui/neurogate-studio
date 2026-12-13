# NeuroAI Hackathon Devpost Submission Pack

## Title

NeuroGate Studio

## Tagline

An offline neuroscience and AI lab linking real neuron equations, spiking networks, and classic ANNs through live decoding, energy, noise, and lesion experiments.

## Inspiration

NeuroAI often appears as two separate stories. In one story, neurons are beautiful electrochemical systems governed by conductances and spikes. In the other, artificial neural networks are matrix multiplications trained on data. NeuroGate Studio was designed to connect those stories in one interactive place. The project asks a direct question. What happens when the spike is treated both as a biological event and as a computational primitive?

## What it does

NeuroGate Studio is a zero-dependency browser laboratory that runs completely offline.

The biophysics bench integrates the four-equation Hodgkin-Huxley model with RK4 and includes conductance sliders, temperature scaling, TTX and TEA channel-blocker presets, firing-rate curves, five Izhikevich cortical firing regimes, and an interactive STDP pairing window.

The decoding bench generates deterministic synthetic neural waveforms and spike trains for four educational classes: Alpha Rest, Sleep Spindle, Motor Imagery, and Rhythmic Spike-Wave. It trains a leaky integrate-and-fire spiking neural network and a conventional ReLU MLP side by side in the browser. Visitors can inspect training loss, held-out accuracy, confusion matrices, spike rasters, feature attribution, noise robustness, and a transparent synaptic-operation versus dense-MAC energy comparison.

The lesion sandbox silences up to 60 percent of hidden neurons in both models. Accuracy curves, raster plots, and attribution maps update live, making redundancy and fragility visible instead of abstract.

The application includes dark and light themes, keyboard-accessible controls, ARIA live updates, local persistence, URL state bookmarks, print-friendly reporting, and deterministic JSON export.

## How we built it

The project is plain HTML, CSS, and JavaScript ES modules. There are no runtime dependencies, no external fonts, no CDN scripts, no analytics, no APIs, and no build step.

The same modules run in the browser and under `node --test`. `src/biophysics.js` implements Hodgkin-Huxley, Izhikevich, RK4 integration, and STDP. `src/neuroai.js` implements the seeded synthetic dataset, spectral and spike-train feature extraction, the LIF spiking network, the MLP baseline, noise sweeps, lesion selection, feature attribution, and energy accounting.

The SNN uses leaky integrate-and-fire hidden neurons over 24 simulation steps. Rate encoding uses a deterministic Bernoulli event stream, while latency encoding emits one early-or-late event per feature. Training optimizes cross-entropy with a deterministic mean-field surrogate gradient through the spiking nonlinearity.

The test suite contains more than 80 deterministic tests. It verifies Hodgkin-Huxley resting potential, spike peak, undershoot, TTX blockade, RK4 convergence, Izhikevich regime differences, STDP causality and exponential decay, dataset reproducibility and separability, at least 85 percent held-out accuracy for both decoders, energy formula invariants, noise behavior, lesion monotonicity for the deterministic curve, accessibility landmarks, ASCII-clean source, and zero external asset or network references.

## Challenges

The main scientific challenge was keeping the project honest while still making it run quickly in a browser. Exact Hodgkin-Huxley integration is computationally heavier than a typical interactive demo, and spiking-network training can become unstable if surrogate gradients are treated carelessly. The final design separates the biological model, the educational spiking decoder, and the conventional ANN instead of pretending they are the same object.

A second challenge was dataset ethics. Real EEG or patient data would be inappropriate for this project and unnecessary for its lesson. The solution was a deterministic synthetic generator with class-specific rhythms, noise, and spike synchrony, paired with tests that verify that the classes are scientifically distinct.

A third challenge was energy comparison. SNN and ANN energy numbers are often quoted without context. NeuroGate Studio prints the exact formula and constants beside the result so the ratio is inspectable rather than theatrical.

## Accomplishments

The finished application is a complete offline laboratory rather than a static poster. It includes real RK4 numerical integration, five distinct cortical firing regimes, causal STDP behavior, two browser-trained decoder families, live lesion experiments, noise robustness curves, spike rasters, confusion matrices, and transparent energy accounting.

The deterministic test suite passes end to end with zero failures and zero skipped tests. Both decoder models exceed the required 85 percent held-out accuracy target on the clean synthetic test split. The repository has zero runtime dependencies and zero external network requirements.

The interface also treats accessibility and boundaries as core features. It includes semantic landmarks, keyboard operable controls, visible focus states, ARIA live updates, print styles, a prominent educational and non-medical banner, and clear labeling of every synthetic signal.

## What we learned

The project shows that spiking computation is not automatically better or worse than dense computation. Its value depends on event sparsity, encoding, robustness, and the hardware assumptions inside an energy model. It also shows that biological plausibility exists on a spectrum. Hodgkin-Huxley captures conductance dynamics, Izhikevich captures firing regimes efficiently, and LIF networks capture event-driven computation, but each is a different simplification.

The lesion experiments make another lesson visible. High clean accuracy can hide brittle internal structure. Watching accuracy, spike rasters, and attribution change together gives a much better picture of model robustness than accuracy alone.

## Honest AI Tools and Authorship Disclosure

Devin SWE-2.1 in T3 Code generated the implementation, deterministic tests, documentation, visual interface, and this submission text under human direction. The generated behavior was checked through automated tests and live browser measurements. No output is presented as a human clinical or experimental result. This disclosure is included in the application, the README, and the exported JSON lab report.

## Educational and Non-Medical Boundary

All waveforms and spike trains in NeuroGate Studio are synthetic teaching signals generated locally in the browser. The project is not a medical device, does not diagnose epilepsy or any other condition, and must not be used as a clinical EEG, patient-monitoring, diagnostic, or treatment tool. The Rhythmic Spike-Wave class is an educational waveform pattern only and is not a clinical label or inference.

## Two-minute Demo Walkthrough

Open the application and read the boundary banner in the header. The first bench is already running.

Use the Hodgkin-Huxley current slider. Watch membrane voltage spike, then change the preset to TTX partial Na+ block. The spike disappears. Return to Healthy and inspect the gating plot to see sodium activation, sodium inactivation, and potassium activation move on different timescales.

Switch to Izhikevich. Compare Regular Spiking with Fast Spiking, then select Chattering and observe the clustered spikes. Scroll to the STDP panel and move the pairing offset from positive to negative. The curve crosses from potentiation into depression and the weight evolution reverses direction.

In the decoder section, choose each synthetic signal class and inspect the four-channel waveform plus input spike raster. Select Train both models. Watch the SNN and ANN progress bars and loss curves. When training finishes, compare held-out accuracy, confusion matrices, SOPs, MACs, and the energy ratio.

Move the noise slider and inspect how the waveform changes. Then move the lesion slider toward 60 percent. The hidden raster loses rows of activity, current lesion accuracy updates, the lesion curve changes, and the feature-attribution bars shift. Finish with Export JSON or Print summary to capture the deterministic lab report.
