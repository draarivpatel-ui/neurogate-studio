# NeuroAI Hackathon Devpost Submission Pack

## Title

NeuroGate Studio

## Tagline

An offline neuroscience and AI lab linking real neuron equations, spiking networks, and classic ANNs through live decoding, energy, noise, and lesion experiments.

## Live Demo

https://aariv.xyz/neurogate-studio/

## Demo Video

https://youtu.be/YMkPDr59e1U

## Repository

https://github.com/draarivpatel-ui/neurogate-studio

## Inspiration

NeuroAI often appears as two separate stories. In one story, neurons are beautiful electrochemical systems governed by conductances and spikes. In the other, artificial neural networks are matrix multiplications trained on data. NeuroGate Studio was designed to connect those stories in one interactive place. The project asks a direct question. What happens when the spike is treated both as a biological event and as a computational primitive?

## What it does

NeuroGate Studio is a zero-dependency browser laboratory that runs completely offline.

The biophysics bench integrates the four-equation Hodgkin-Huxley model with RK4 and includes conductance sliders, a rate multiplier for gating kinetics, TTX (illustrative 88% Na+ conductance scaling) and TEA (illustrative 65% K+ conductance scaling) channel-blocker presets with explicit effective-conductance readouts, firing-rate curves, five Izhikevich cortical firing regimes, and an interactive STDP pairing window. A pharmacological dose-response panel sweeps TTX Na+ or TEA K+ block from 0 to 100 percent in 21 deterministic steps from the healthy baseline and marks the first dose that silences the neuron.

The decoding bench generates deterministic synthetic neural waveforms and spike trains for four educational classes: Alpha Rest, Sleep Spindle, Motor Imagery, and Rhythmic Spike-Wave. It trains a leaky integrate-and-fire spiking neural network and a conventional ReLU MLP side by side in the browser. A visible pipeline strip shows the true signal path: Recorded Signal (24-neuron population) -> 10 Summary Features -> Rate- or Latency-Encoded Input Spikes -> SNN Hidden Raster, with each stage rendered as its own raster plot. Visitors can inspect training loss, held-out accuracy, confusion matrices, spike rasters, zero-ablation feature sensitivity across all 32 test samples (4 classes), noise robustness, and an idealized FP32 event-driven hardware energy estimate that shows its operation counts, assumed costs, and omitted costs. One button runs a guided demo from a sodium block to training to the noise test.

The lesion sandbox silences up to 60 percent of hidden neurons in both models. Accuracy curves, raster plots, and attribution maps update live, making redundancy and fragility visible instead of abstract.

The application includes dark and light themes, keyboard-accessible controls, ARIA live updates, local persistence, URL state bookmarks, print-friendly reporting, `#sim=` share links that restore the exact experiment state, a one-page print lab sheet, and deterministic JSON export.

## Potential Impact

NeuroGate Studio is designed for AP Biology and introductory neuroscience classrooms that do not have a wet-lab patch-clamp rig. A student can block sodium channels, watch the action potential disappear, and then see a simplified version of that same spike used as the computing unit of a trained network. No account or install is needed.

Students could learn how ion channels create a spike, how spiking computation differs from an ordinary neural network, and how to test a claim with noise, repeated seeds, and visible assumptions.

The spike is the bridge between neuroscience and AI. It appears first as a biological event and then as a unit of computation, and both can be changed and measured on one page. This describes intended use. The project has not been tested in a classroom.

## How we built it

The project is plain HTML, CSS, and JavaScript ES modules. There are no runtime dependencies, no external fonts, no CDN scripts, no analytics, no APIs, and no build step.

The same modules run in the browser and under `node --test`. `src/biophysics.js` implements Hodgkin-Huxley, Izhikevich, RK4 integration, and STDP. `src/neuroai.js` implements the seeded synthetic dataset, spectral and spike-train feature extraction, the LIF spiking network, the MLP baseline, noise sweeps, lesion selection, feature attribution, and energy accounting.

The SNN uses leaky integrate-and-fire hidden neurons over 24 simulation steps. Rate encoding uses a deterministic Bernoulli event stream, while latency encoding emits one early-or-late event per feature. Training optimizes the readout with deterministic cross-entropy; the hidden-layer update is a mean-field activity-gated heuristic, not surrogate-gradient backpropagation through time (BPTT) through discrete spikes.

The test suite contains 190 deterministic tests. It verifies Hodgkin-Huxley resting potential, spike peak, undershoot, TTX blockade, RK4 convergence, Izhikevich regime differences, STDP causality and exponential decay, dataset reproducibility and separability, at least 85 percent held-out accuracy for both decoders, energy formula invariants, noise behavior, lesion monotonicity for the deterministic curve, accessibility landmarks, clean source encoding (ASCII plus the µ and ² unit symbols), and zero external asset or network references.

## Challenges

The main scientific challenge was keeping the project honest while still making it run quickly in a browser. Exact Hodgkin-Huxley integration is computationally heavier than a typical interactive demo, and spiking-network training can become unstable if surrogate gradients are treated carelessly. The final design separates the biological model, the educational spiking decoder, and the conventional ANN instead of pretending they are the same object.

A second challenge was dataset ethics. Real EEG or patient data would be inappropriate for this project and unnecessary for its lesson. The solution was a deterministic synthetic generator with class-specific rhythms, noise, and spike synchrony, paired with tests that verify that the classes are scientifically distinct.

A third challenge was energy comparison. SNN and ANN energy numbers are often quoted without context. In our test the spiking network runs about 401 sparse synaptic operations per sample against 224 dense MACs, so it does more operations. The ANN estimate is about 2.85 times the SNN estimate only because an accumulate is assumed to cost 0.9 pJ and a multiply-accumulate costs 4.6 pJ (45 nm FP32 multiply 3.7 pJ + add 0.9 pJ = 4.6 pJ MAC, from Horowitz, ISSCC 2014 Table 1.1). Every energy number is an idealized FP32 event-driven hardware estimate, not the energy of this dense FP64 browser implementation; encoding, membrane leak, readout, and memory/data-movement costs are omitted. The page prints the counts and constants beside the result and says it is not a hardware measurement.

A fourth challenge was a fair noise test. An earlier version added noise to the brain waves but not to the spikes, which made the ordinary network look untouched by noise. Now both inputs are corrupted by the same matched corruption fraction (waveform SNR in dB maps to spike-bin replacement probability 1 / (1 + 10^(SNR/10))) and averaged over five fixed seeds. At 0 dB the ordinary network averages 96.9 percent and the spiking network 84.4 percent, and the ordinary network leads on every seed. At -5 dB the averages are 75.0 and 60.0 percent, and the ordinary network wins four seeds and ties one. That last order is less certain because it changes when the assumed background firing rate is raised.

## Accomplishments

The finished application is a complete offline laboratory rather than a static poster. It includes real RK4 numerical integration, five distinct cortical firing regimes, causal STDP behavior, two browser-trained decoder families, live lesion experiments, noise robustness curves, spike rasters, confusion matrices, and transparent energy accounting.

The deterministic Node test suite passes with zero failures and zero skipped tests. It verifies the claims that can be checked in Node; interactive browser rendering is verified manually in the browser, not by the Node suite. Both decoder models exceed the required 85 percent held-out accuracy target on the clean synthetic test split. The repository has zero runtime dependencies and zero external network requirements.

The interface also treats accessibility and boundaries as core features. It includes semantic landmarks, keyboard operable controls, visible focus states, ARIA live updates, print styles, a visible educational and non-medical notice, and clear labeling of every synthetic signal.

## What we learned

The project shows that spiking computation is not automatically better or worse than dense computation. Its value depends on event sparsity, encoding, robustness, and the hardware assumptions inside an energy model. It also shows that biological plausibility exists on a spectrum. Hodgkin-Huxley captures conductance dynamics, Izhikevich captures firing regimes efficiently, and LIF networks capture event-driven computation, but each is a different simplification.

The lesion experiments make another lesson visible. High clean accuracy can hide brittle internal structure. Watching accuracy, spike rasters, and attribution change together gives a much better picture of model robustness than accuracy alone.

## Honest AI Tools and Authorship Disclosure

This project was built with AI coding assistance under human direction. An AI coding agent generated the implementation, deterministic tests, documentation, visual interface, and this submission text, and later revised the noise test, the energy wording, the guided demo, the tests, and the documentation. The author reviewed and verified all changes. The generated behavior was checked through the deterministic Node test suite, and browser rendering was checked manually in the browser. No output is presented as a human clinical or experimental result. This disclosure is included in the application, the README, and the exported JSON lab report.

## Educational and Non-Medical Boundary

All waveforms and spike trains in NeuroGate Studio are synthetic teaching signals generated locally in the browser. The project is not a medical device, does not diagnose epilepsy or any other condition, and must not be used as a clinical EEG, patient-monitoring, diagnostic, or treatment tool. The Rhythmic Spike-Wave class is an educational waveform pattern only and is not a clinical label or inference.

## Two-minute Demo Walkthrough

Open the application and select Show me. A healthy neuron fires, TTX blocks 88% of sodium channels (120 set -> 14.4 mS/cm² effective), and the spikes stop. Both networks then train, and the page moves to the noise test, where each result is a mean and range over five seeds.

After the guided demo, use the Hodgkin-Huxley current slider. Watch membrane voltage spike, then change the preset to TTX (88% Na+ block). The slider readout shows the effective conductance drop from 120 to 14.4 mS/cm² and the spike disappears. Return to Healthy and inspect the gating plot to see sodium activation, sodium inactivation, and potassium activation move on different timescales.

Switch to Izhikevich. Compare Regular Spiking with Fast Spiking, then select Chattering and observe the clustered spikes. Scroll to the STDP panel and move the pairing offset from positive to negative. The curve crosses from potentiation into depression and the weight evolution reverses direction.

In the decoder section, choose each synthetic signal class and inspect the four-channel waveform plus input spike raster. Select Train both models. Watch the SNN and ANN progress bars and loss curves. When training finishes, compare held-out accuracy, confusion matrices, SOPs, MACs, and the energy estimate with its assumed costs.

Move the noise slider and inspect how the waveform and the spike raster change. Then move the lesion slider toward 60 percent. The hidden raster loses rows of activity, current lesion accuracy updates, the lesion curve changes, and the zero-ablation sensitivity bars shift. Finish with Export JSON or Print summary to capture the deterministic lab report.
