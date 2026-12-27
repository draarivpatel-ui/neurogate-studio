# NeuroGate Studio

NeuroGate Studio is a complete offline neuroscience and artificial intelligence laboratory for the NeuroAI Hackathon theme, exploring the human mind through the tool of artificial intelligence. It connects membrane-level biophysics, spike-timing plasticity, spiking neural networks, and a conventional artificial neural network in one deterministic browser instrument.

The application is educational. Every waveform and spike train is synthetic, generated locally, and clearly labeled. It is not a medical device, not a clinical EEG product, and not a diagnostic tool.

Try it live at https://aariv.xyz/neurogate-studio/

Demo video: https://youtu.be/YMkPDr59e1U

Repository: https://github.com/draarivpatel-ui/neurogate-studio

## Potential Impact

NeuroGate Studio is designed for AP Biology and introductory neuroscience classrooms that do not have a wet-lab patch-clamp rig. Recording a real neuron takes specialized equipment, live tissue, and training. Here a student can block sodium channels and see the action potential disappear in a browser, with no account and no install.

Students could use it to learn three things.

1. How sodium and potassium conductances create a spike, and why a channel block silences it.
2. How a network can compute with spikes, and how that differs from an ordinary artificial neural network.
3. How to question a result by adding noise, repeating it over several seeds, and checking the assumptions behind a number.

The bridge between neuroscience and AI is the spike itself. The first bench shows a spike as a biological event made by ion channels. The second bench uses a simplified spiking neuron as the computing unit of a classifier and trains it beside a conventional network on the same signals. Students see what the biological idea keeps, what it simplifies, and where it does not win.

This is intended use. The project has not been tested in a classroom, and it makes no claim about measured learning gains.

## Guided demo

Select **Show me** at the top of the page. It blocks sodium channels in a healthy neuron, trains both networks, and ends on the noise test. Your own neuron settings are restored after the first step.

## Run the application

No install step is required.

```bash
cd neurogate-studio
python3 -m http.server 8000
```

Open `http://localhost:8000` in a browser. The application also works as a static GitHub Pages site because every file is plain HTML, CSS, and JavaScript.

## Run the deterministic tests

```bash
cd neurogate-studio
node --test
```

The suite contains 190 deterministic tests. There are no runtime dependencies, no development dependencies, no package install step, and no build step. The browser and Node import the exact same ES modules. `npm run check` additionally validates JavaScript syntax, DOM id references, and CSS token definitions with zero dependencies.

## Architecture

```text
index.html          application structure, safety boundary, accessibility landmarks
styles.css          dark and light scientific-instrument theme, responsive and print rules
app.js              browser state, SVG rendering, training orchestration, persistence, export
src/biophysics.js   Hodgkin-Huxley, Izhikevich, STDP, RK4 integration
src/neuroai.js      synthetic neural data, feature extraction, LIF-SNN, MLP-ANN, lesions
tests/neurogate.test.mjs
                    deterministic node:test suite covering physics, learning, energy, and hygiene
```

## Biophysical neuron models

### Hodgkin-Huxley

The conductance lab integrates the four classic state variables `V, m, h, n` with fixed-step fourth-order Runge-Kutta integration.

```text
Cm dV/dt = Iext - INa - IK - IL
INa = gNa m^3 h (V - ENa)
IK = gK n^4 (V - EK)
IL = gL (V - EL)
dm/dt = alpha_m(V)(1 - m) - beta_m(V)m
dh/dt = alpha_h(V)(1 - h) - beta_h(V)h
dn/dt = alpha_n(V)(1 - n) - beta_n(V)n
```

The implementation uses absolute millivolt units with `ENa = 55 mV`, `EK = -77 mV`, and `EL = -54.4 mV`. Sliders control injected current, sodium conductance, potassium conductance, leak conductance, and a rate multiplier that scales the gating kinetics. Presets model healthy channels, TTX with an illustrative 88% sodium conductance scaling, TEA with an illustrative 65% potassium conductance scaling, and a hyperexcitable state with 22% more sodium, 18% less potassium, and 10% less leak conductance. The TTX and TEA percentages are illustrative conductance scaling for teaching, not measurements from a specific drug study. When a preset applies a hidden multiplier, the slider readout shows both the set value and the effective conductance (for example, `120 set -> 14.4 mS/cm² effective (88% Na+ block)`). The dose-response panel sweeps the sodium or potassium block from 0 to 100 percent in 21 deterministic steps from the healthy baseline and marks the first dose that silences the neuron.

The automated tests check resting potential near `-65 mV`, action potential peaks above `+20 mV`, hyperpolarization undershoot, spike elimination under the TTX preset, finite rate equations near singularities, and RK4 timestep convergence.

### Izhikevich cortical reduction

The cortical neuron bench integrates the two-equation reduction

```text
dv/dt = 0.04v^2 + 5v + 140 - u + I
du/dt = a(bv - u)
if v reaches 30, v is reset to c and u is increased by d
```

Five canonical parameter sets are included: Regular Spiking, Fast Spiking, Intrinsically Bursting, Chattering, and Low-Threshold Spiking. The interface compares firing rate across the regimes.

The integrator uses deterministic fine-step RK4 (default `dt = 0.025 ms`) with a post-step `v >= 30 mV` reset for smooth sub-threshold integration, rather than Izhikevich's original 0.5 to 1 ms forward Euler loop. The finer RK4 step keeps the sub-threshold trajectory smooth and spike times stable; the canonical `(a, b, c, d)` parameters and the reset rule are unchanged from the published model.

### Spike-timing-dependent plasticity

The STDP bench uses the causal pair window

```text
Delta w = A+ exp(-Delta t / tau+)    when Delta t > 0
Delta w = -A- exp(Delta t / tau-)    when Delta t < 0
```

where `Delta t = tpost - tpre`. Positive offsets therefore produce potentiation and negative offsets produce depression. The page shows both the exponential window and weight evolution across repeated pairings.

## Synthetic neural decoding dataset

The dataset is class-balanced and fully deterministic. It does not contain patient data. Four scientifically distinct teaching classes are generated at 128 Hz across four synthetic channels, with a paired 24-neuron spike train.

1. Alpha Rest, an 8-12 Hz calm rhythm.
2. Sleep Spindle, a 12-15 Hz waxing and waning burst.
3. Motor Imagery, 9-11 Hz mu desynchronization followed by beta rebound.
4. Rhythmic Spike-Wave, a high-amplitude synchronous 3-4 Hz pattern.

The decoder does not train directly on raw patient-like samples. It extracts ten interpretable features from the synthetic waveform and spike train, including relative band power, mu suppression, beta rebound, synchrony, mean spike rate, burst index, and channel asymmetry. This makes the decision pipeline inspectable by students.

## Models trained in the browser

### MLP-ANN

The conventional baseline is a feedforward multilayer perceptron with a 10-feature input, a 16-neuron ReLU hidden layer, and a 4-class softmax output. It is trained with full-batch backpropagation and cross-entropy loss.

### LIF-SNN

The spiking network uses leaky integrate-and-fire hidden neurons over 24 discrete simulation steps. Rate encoding uses a deterministic Bernoulli event stream whose event probability follows the normalized feature rate; latency encoding emits one early-or-late event per feature. Both encodings are exactly reproducible. Training optimizes the readout with deterministic cross-entropy. The hidden-layer update is a mean-field activity-gated heuristic, not surrogate-gradient backpropagation through time (BPTT) through discrete spikes: the readout error is scaled by a smooth function of the time-averaged membrane potential and an activity gate, then applied to the input weights. This is an educational heuristic rather than a claim of exact biological backpropagation.

## Energy accounting

Every energy number is an idealized FP32 event-driven hardware estimate (Horowitz, ISSCC 2014 Table 1.1: 45 nm FP32 multiply 3.7 pJ + add 0.9 pJ = 4.6 pJ MAC; 0.9 pJ accumulate SOP), not the energy of this dense FP64 browser implementation. The estimate omits encoding, membrane leak, readout, and memory/data-movement costs, and every part of it is shown.

```text
ANN dense MACs = input_size x hidden_size + hidden_size x output_size
ANN energy = dense MACs x 4.6 pJ (45 nm FP32 multiply 3.7 pJ + add 0.9 pJ = 4.6 pJ MAC, Horowitz ISSCC 2014 Table 1.1)
SNN SOPs = input spike events x hidden fanout + hidden spike events x output fanout
SNN energy = spike-triggered SOPs x 0.9 pJ
energy ratio     = ANN pJ / SNN pJ
```

With rate encoding the spiking network runs about 401 sparse synaptic operations per sample and the ANN runs 224 dense MACs. The spiking network therefore does about 1.79 times as many operations, not fewer. The estimated ANN energy is still about 2.85 times the SNN estimate, and that difference comes entirely from assuming 0.9 pJ for an accumulate (AC) and 4.6 pJ for a multiply-accumulate (MAC, from Horowitz ISSCC 2014 Table 1.1: 45 nm FP32 multiply 3.7 pJ + add 0.9 pJ in 45 nm CMOS). With latency encoding the ratio is about 1.53.

These are educational estimates, not measurements of a chip. The count leaves out the 384 membrane leak updates the spiking network makes per sample (24 steps for 16 neurons), plus encoding, readout, and memory/data-movement costs. Charging those at the MAC cost of 4.6 pJ would erase the gap, and a test in the suite checks that statement.

## Noise and lesion experiments

The noise test corrupts both inputs by the same share, called the matched corruption fraction. The waveform is labeled by SNR in dB; the spike train uses the matched corruption fraction `1 / (1 + 10^(SNR / 10))`, which is 50 percent at 0 dB. The waveform receives Gaussian noise that makes up that share of its total power. Each spike bin is replaced, with that same probability (the matched corruption fraction), by background firing at 8 Hz, the base rate the generator starts from before any class-specific change. Both trained networks then classify the same corrupted samples without retraining.

Each result is the mean over five fixed noise seeds on 32 held-out samples. The last column counts the seeds each network wins. These are the rate-encoded results.

| SNR | SNN mean (range) | ANN mean (range) | Seeds won |
| --- | --- | --- | --- |
| 10 to 30 dB | 100.0% | 100.0% | All 5 tied |
| 0 dB | 84.4% (78.1 to 90.6) | 96.9% (93.8 to 100.0) | ANN 5, SNN 0 |
| -5 dB | 60.0% (50.0 to 68.8) | 75.0% (68.8 to 84.4) | ANN 4, SNN 0, tied 1 |

This honest negative result is the point of the instrument. You can test neuromorphic trade-offs directly in the browser with visible assumptions instead of taking hype on faith. Under the stated conditions the ordinary network is more robust at both 0 dB and -5 dB, while the spiking network uses roughly 2.85 times lower estimated synaptic energy under the Horowitz FP32 assumptions. The order at -5 dB depends on the assumed background rate. At 10 Hz the means are 54.4% for the SNN and 57.5% for the ANN, and at 12 Hz they are 59.4% and 46.9%. The seeds vary the noise only. They do not retrain the networks, so this is not evidence about spiking networks in general. Change the background rate, the encoding, or the energy constants and the conclusion changes. That falsifiability is the feature.

The lesion sandbox silences a selected fraction of hidden neurons in both models. Random lesions use fixed base seed 51 with derived per-model seeds (SNN = 51 + 101 = 152, ANN = 51 + 202 = 253) and are reproducible; the curve is one deterministic lesion ordering rather than a confidence interval. Top-active lesions rank neurons by mean activity on the training data. The spike raster, accuracy table, lesion curve, and zero-ablation feature-sensitivity bars update from the same lesion state.

## Persistence and reporting

Control settings are saved locally in `localStorage`. The bookmark action writes the complete control state into the URL hash and copies the bookmark when clipboard permission is available. Copy experiment link places a `#sim=` share link on the clipboard that restores the exact experiment state in a fresh browser. The print actions use the browser's native print dialog and include a one-page lab sheet. The export action downloads a deterministic JSON lab report containing settings, physics measurements, accuracy, energy accounting, noise results, lesion results, the non-medical boundary, and the AI authorship disclosure.

## Honest AI disclosure

This project was built with AI coding assistance under human direction. An AI coding agent generated the implementation, tests, documentation, and submission text, and later revised the noise test, energy wording, guided demo, tests, and documentation. The author reviewed and verified all changes. The project behavior is not left as an unsupported model claim. The deterministic `node --test` suite checks the physics, learning, energy arithmetic, and hygiene claims that can be verified in Node. Browser rendering and interaction are verified manually in the browser; the Node suite does not measure live browser behavior.

## Safety and scientific limitations

NeuroGate Studio is a teaching instrument. The signals are synthetic. The feature extraction and network sizes are deliberately small so they can run offline in a browser. The energy constants are transparent estimates. The STDP and Izhikevich models are simplifications of biological complexity. None of the outputs should be interpreted as clinical evidence, diagnosis, or measurement of a real person.

## License

MIT. See `LICENSE`.
