// Local fallback for missing publication images (replaces the old
// picsum.photos dependency: no external request, no random photos).
window.PLACEHOLDER_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">' +
  '<rect width="400" height="300" fill="#0c162c"/>' +
  '<rect x="0.5" y="0.5" width="399" height="299" fill="none" stroke="#2a3a5a"/>' +
  '<circle cx="200" cy="132" r="34" fill="none" stroke="#9ec9ff" stroke-width="1.5" stroke-dasharray="6 5"/>' +
  '<text x="200" y="196" text-anchor="middle" fill="#9fb1cc" font-family="monospace" font-size="12" letter-spacing="2">IMAGE UNAVAILABLE</text>' +
  '</svg>');

// Publication figures ship at 400/640/1000 px wide. Build the srcset from the
// 1000w path so the data table only has to name one file. Anything else (the
// headshot, the placeholder) gets an empty srcset and is left alone.
window.imgSrcset = p => /-1000\.webp$/.test(p || '')
  ? [400, 640, 1000].map(w => `${p.replace('-1000.webp', `-${w}.webp`)} ${w}w`).join(', ')
  : '';

// Mobile device detection
const isMobileDevice = document.documentElement.classList.contains('mobile-device');

// Mobile: Panel interactions and controls
if (isMobileDevice) {
  document.addEventListener('DOMContentLoaded', () => {
    const leftPanel = document.getElementById('leftPanel');
    const rightPanel = document.querySelector('.right');
    const sectionTitle = document.querySelector('.section-title');
    const instructionsToggle = document.getElementById('instructionsToggle');
    const legend = document.getElementById('legendText');
    const canvas = document.getElementById('canvas3d');
    
    // Remove all expand/reduce functionality - animation always stays at fixed reduced size
    // Just ensure animation is always at reduced size
    if (leftPanel) {
      leftPanel.classList.remove('expanded');
      // height comes from CSS (demo/mobile.css: 40vh, and the fullscreen
      // class). Writing it inline here fought that rule and forced it to be
      // !important just to be seen.
      leftPanel.style.height = '';
      leftPanel.style.minHeight = '';
    }
    
    if (rightPanel) {
      rightPanel.classList.remove('expanded', 'shrunk');
      rightPanel.style.maxHeight = '';
    }
    
    // Instructions toggle - restore old mobile legend content
    if (instructionsToggle && legend) {
      // Set the old mobile-specific legend content
      legend.innerHTML = '<div style="text-align:center; line-height:1.4;"><span class="legend-title"><strong>Tips to navigate in the Interactive 3D Solar System</strong></span><br>Objects with yellow markers have publications · Click planets to highlight publications · ✋ Rotate: drag to orbit · ✢ Pan: click button or Shift+drag to translate · Scroll/pinch to zoom · Click publication to see details & zoom to planet · ⟷ Drag center divider to resize panels</div>';
      
      // Remove active/visible classes so legend starts hidden on mobile
      legend.classList.remove('active', 'visible');
      legend.onclick = null; // Remove the toggleHelp onclick from HTML
      
      instructionsToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        legend.classList.toggle('visible');
        instructionsToggle.textContent = legend.classList.contains('visible') 
          ? 'Hide interaction tips' 
          : 'View interaction tips';
      });
    }
    
    // Mobile zoom handlers will be initialized after camera is created
    // (see code after camera initialization)
    
    // Force initial canvas resize for mobile to fix distortion
    setTimeout(() => {
      if (typeof onWindowResize === 'function') {
        onWindowResize();
        setTimeout(() => onWindowResize(), 100);
        setTimeout(() => onWindowResize(), 300);
      }
    }, 100);
  });
}

// Static Neural Network Background (MLP-style)
function createStaticNeuralNetwork(containerId, layers = [6, 8, 6, 4]) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  const width = container.offsetWidth;
  const height = container.offsetHeight;
  const nodes = [];
  
  const layerSpacing = width / (layers.length + 1);
  
  layers.forEach((nodeCount, layerIndex) => {
    const x = layerSpacing * (layerIndex + 1);
    const nodeSpacing = height / (nodeCount + 1);
    
    for (let i = 0; i < nodeCount; i++) {
      const y = nodeSpacing * (i + 1);
      
      const node = document.createElement('div');
      node.className = 'neural-node';
      node.style.left = x + 'px';
      node.style.top = y + 'px';
      container.appendChild(node);
      
      nodes.push({ x, y, layer: layerIndex });
    }
  });
  
  // Connect nodes between adjacent layers
  for (let i = 0; i < nodes.length; i++) {
    const node1 = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const node2 = nodes[j];
      
      if (node2.layer === node1.layer + 1) {
        const distance = Math.sqrt(
          Math.pow(node2.x - node1.x, 2) +
          Math.pow(node2.y - node1.y, 2)
        );
        
        const line = document.createElement('div');
        line.className = 'neural-line';
        const angle = Math.atan2(node2.y - node1.y, node2.x - node1.x);
        line.style.left = node1.x + 'px';
        line.style.top = node1.y + 'px';
        line.style.width = distance + 'px';
        line.style.transform = `rotate(${angle}rad)`;
        container.appendChild(line);
      }
    }
  }
}

setTimeout(() => {
  createStaticNeuralNetwork('headerNeural', [1, 2, 3, 4, 4, 3, 2, 1]);
  createStaticNeuralNetwork('rightNeural', [4, 5, 8, 6, 4]);
  // createStaticNeuralNetwork('detailNeural', [3, 5, 7, 5, 3]);
}, 100);

// PUBLICATION DATA - CUSTOMIZE HERE
const PUBS = [
  { 
    id: "mit", 
    title: "Signal processing and clustering with ML for smart fiber data from the ISS", 
    summary: "At MIT Responsive Environments (Dr. Joseph Paradiso), I developed AI architectures to correlate entangled signals captured by embedded smart fibers designed for the ISS, focusing on robust multi‑modal sensing, alignment, and interpretable inference under resource constraints.",
    inst: "MASSACHUSETTS INSTITUTE OF TECHNOLOGY", 
    subInst: "Media Lab · Responsive Environments · 2025 · Dr. Joseph Paradiso",
    icon: "https://picsum.photos/seed/mit/400/300", 
    body: "ISS",
    desc: "Developed a machine learning and signal processing pipeline to automatically analyze and cluster over 100,000 of triggers from a new instrument sent to the International Space Station (ISS) and identify their probable causes. This instrument is based off of custom-made piezoelectric fibers woven  into the outer insulation layer, is designed to detect micrometeorite impacts on the structure, improving eventually real-time structural health monitoring in orbit."+
    "<br><br>Paper under review",
    extendedDesc: "This work focused on developing a data cleansing, signal processing, and machine learning pipeline to analyze and automatically cluster the large dataset collected by a novel instrument deployed on the International Space Station (ISS).<br>The instrument was designed and developed during Dr. Juliana Cherston’s PhD thesis [1] and consists of custom-made piezoelectric fibers woven into the spacecraft’s outer insulation layer. These fibers aim to detect micrometeorite impacts on the ISS exterior, eventually providing a pathway toward real-time structural health monitoring in orbit.<br><br>During its deployment the system recorded more than 100,000 signal triggers, which by far exceeded what could be analyzed manually. Based on my first analysis I developed a pipeline combining signal processing and unsupervised machine learning techniques to automatically cluster and classify these signals, identifying those most likely corresponding to genuine micrometeorite impacts.<br>For this likely-cause identification ground-truth data for genuine micrometeorite impacts were established through controlled high-velocity impact testing using terrestrial facilities such as the Laser-Induced Particle Impact Test (LIPIT) at MIT and the Van de Graaff accelerator at LASP. These experiments generated calibrated piezoelectric response signals corresponding to known particle sizes, velocities, and impact angles. The resulting signatures on all fibers were used to define the expected response characteristics of true impacts, providing a physical basis for validating and interpreting the machine learning clustering results from ISS data."+
    "<br><br><a href='https://dspace.mit.edu/handle/1721.1/152029?show=full' target='_blank'>Additional literature</a>: J. Cherston; The Well-Dressed Spacecraft: Textiles for Cosmic Dust Metrology, (September 2022).",
    links: [{t: "Lab page", u: "https://www.media.mit.edu/groups/responsive-environments/overview/"}],
    img: "images/mit-iss-1000.webp"
  },
  { 
    id: "swot", 
    title: "From Space to Sea: an application of machine learning to identify soliton in SWOT satellite data", 
    summary: "Built a CV pipeline to detect and track internal waves (solitons) in SWOT imagery to support large‑scale ocean studies; recognized with a JPL Spotlight Technology Award.",
    inst: "NASA JET PROPULSION LABORATORY", 
    subInst: "NASA JPL · Oral presentation, AGU 2024 · paper in progress · Dr. Thomas Lu",
    icon: "https://picsum.photos/seed/swot/400/300", 
    body: "Earth",
    desc: "Built a computer vision pipeline to automatically detect internal ocean waves (solitons) in several hundreds of thousands satellite images from the Surface Water and Ocean Topography (SWOT) mission. The model processes high-resolution remote sensing imagery and applies image cleansing as well as enhancing before automatically identifying wave patterns on the ocean surface. This software provides oceanographers with a novel capability to quickly identify ocean features and thus perform this at global scales.",
    extendedDesc: "This project applied deep learning and computer vision to SWOT’s satellite imagery to identify internal wave phenomena that were previously labor-intensive to find. I developed custom image analysis algorithms to spot patterns of soliton on the ocean surface to better understand their propagation across sequential swaths. Several signal preprocessing steps and a continual learning strategy were integrated so that the model improves as more SWOT data streams in. By developing parallelization capabilities in the preprocessing and detection pipelines the resulting system can analyze hundreds of thousands of images representing SWOT’s sea surface height (SSH) data, detecting internal wave events that influence ocean mixing and energy repartition. This work provides: oceanographers with an automated, scalable method to detect internal waves across the globe, enabling insights into ocean energy transport. The pipeline’s output has been delivered as a practical software tool, accelerating feature detection with an AI-assisted approach."+
    "<br><br><strong>Acknowledgment</strong>: JPL Spotlight Technology award in May 2024."+
    "<br><strong>Publications and presentations</strong>: 1 abstract accepted at AGU24, 1 oral presentation at AGU24 and 1 paper currently in progress",
    authors: "<strong>G. Bardi</strong>, T. Lu, M. Archer, J. Wang", 
    // venue: "AGU 2024",
    links: [{t: "Accepted for oral presentation - link to abstract", u: "https://agu.confex.com/agu/agu24/meetingapp.cgi/Paper/1655008"}],
    img: "images/swot-1000.webp",
    // 84-frame animated WebP, 3 MB. Only the detail view is big enough to read
    // the slides, so the list gets the still first frame via img/srcset above
    // and the animation loads on click.
    imgAnimated: "images/swot.webp"
  },
  { 
    id: "rover", 
    title: "Digital twin and physics informed machine learning for rover motion simulation", 
    summary: "Interoperable digital twins in Omniverse with FEM ground truth to train fast, physically consistent motion predictors for granular terrains and traverse planning.",
    inst: "NASA JET PROPULSION LABORATORY", 
    subInst: "NASA JPL · Full paper, IAC 2024 · Dr. Thomas Lu",
    icon: "https://picsum.photos/seed/rover/400/300", 
    body: "VIPER",  
    desc: "Created a physics-informed machine learning model for real time prediction of rover mobility on lunar terrain to enable integration of digital twins in virtual test bed based on Omniverse. The system fuses ODEs (Ordinary Differential Equations) with neural networks trained on high-fidelity finite element (FEM) simulations. On the performed tests, the approach proved to speed up predictions by replacing 90-minute FEM simulations with real time ML predictions while providing similar accuracy, enabling real time decision-making.",
    extendedDesc: "With the goal to improve real time motion prediction on Moon regolith for a virtual test lab with rover digital twins, I developed a physics informed machine learning (PIML) architecture that merges Newton's second law with neural networks to emulate how a rover moves on loose lunar soil. Solving the issue of limited available dataset for training by identifying Chrono Engine developed by University of Wisconsin and tested in cooperation with NASA Ames, we generated a rich ground-truth dataset of rover behavior under various slope conditions using Omniverse and Fusion 360. The PIML model mixing mechanics laws and simple neural network was then trained on these simulations with different slopes, capturing complex terramechanics in its parameters. By injecting physical knowledge (through ordinary differential equations) into the network’s design, the model achieved high accuracy, reducing position error from meters to mere centimeters. The main advantage of this method being the inference time reducing from hours with full FEM simulation to real time (~0.2 seconds) with PIML. This physics-informed ML approach effectively creates a real time motion prediction on Moon surface, enabling digital twins testing and mission planners to quickly evaluate rover routes, anticipate slippage or sinkage, and make on-the-fly decisions. The work demonstrates an original solution for space robotics, combining simulation, machine learning, and understanding of mechanics equations of motion to tackle the challenge of real-time prediction in off-world environments.",
    authors: "<strong>G. Bardi</strong>, T. Lu, E. Chow",
    venue: "International Astronautical Congress 2024", 
    links: [{t: "Link to full paper ", u: "https://www.researchgate.net/publication/388579787_Digital_Twin_and_Physics_Informed_Machine_Learning_for_Rover_Motion_Simulation"}],
    img: "images/rover-1000.webp"
  },
  { 
    id: "lunarfm", 
    title: "Lunar Foundation Model", 
    summary: "Team project to unify GRAIL, LRO/LOLA, MiniRF, Clementine into a queryable foundation model for lunar science and operations.",
    inst: "FRONTIER DEVELOPMENT LAB (FDL)", 
    subInst: "FDL · NASA & Google partnership · ICLR 2026 Workshop FM4Science · Dr. Raul Ramos",
    icon: "https://picsum.photos/seed/lunar/400/300", 
    body: "LRO",
    desc: "Team project to unify GRAIL, LRO/LOLA, MiniRF, Clementine into a queryable foundation model for lunar science and operations.",
    extendedDesc: "We used a wide array of lunar datasets from missions like GRAIL (gravity field), LRO/LOLA (topography), Clementine (multispectral imagery), and Mini-RF (radar) to train a  visual transformer to grasp a multimodal understanding of the Moon. Rather than treating each dataset in isolation, the foundation model fuses them, learning the complex interdependencies (e.g. how surface mineral signals correlate with subsurface density or gravity anomalies) to answer complex tasks. Through multi masked autoencoder, we obtained condensed informative embeddings that can be used for downstream tasks, similarity search or to augment the vocabulary of an LLM. Users can interact with this model via high-level queries for example, asking which regions have high titanium content or predict geologic features of a given location and receive informed answers with supporting maps. The system thus functions as an AI lunar agent, capturing both measured data and learned predictions about unmeasured properties. By providing instant access to integrated lunar information, the Lunar Foundation Model aims at supporting scientific discovery or mission planning. It represents a shift from siloed analysis to a holistic, data-driven approach for planetary science, illustrating how foundation models can accelerate our return to the Moon with better information and confidence.",
    authors: "J. Gawlikowski, M. Girona-Mata, S. Goski, G. Bardi, A. Calzada-Diaz, S. Kaczmarek, R. Ramos-Pollán", 
    venue: "ICLR 2026 Workshop on Foundation Models for Science (FM4Science)",
    links: [{t: "ICLR 2026 workshop paper (OpenReview)", u: "https://openreview.net/forum?id=qL3urVXklF"},
            {t: "LunarFM: A Shared Multimodal Representation of the Moon’s Surface (arXiv:2607.22408)", u: "https://arxiv.org/abs/2607.22408"},
            {t: "Link to website and technical presentation", u: "https://lunarlab.ai/"}],
    img: "images/lunarlab2-1000.webp"
  },
  { 
    id: "esa", 
    title: "Moon Mineral Classification from VNIR", 
    summary: "1D convolutional classifier for spectrometer time‑series to support astronaut sampling; improved accuracy and reduced variance vs. a prior CNN baseline. Report is internal/confidential.",
    inst: "EUROPEAN SPACE AGENCY - EUROPEAN ASTRONAUT CENTER", 
    subInst: "ESA European Astronaut Centre · Confidential manuscript, 2022 · Dr. Igor Drozdovsky",
    icon: "https://picsum.photos/seed/esa/400/300", 
    body: "Moon",
    desc: "Contributed to the development of the Machine Learning capabilities of a comprehensive tool set developed to be sent to the Moon to help astronauts select relevant lunar rocks to bring back to Earth.The goal of this CNN based model was to predict the mineral composition of lunar rocks and mineral based on their visible and near-infrared (VNIR) spectra. After improving the current CNN, I proposed a new method improving the best CNN accuracy by 15%, and reducing the variance by 90%.",
    extendedDesc: "At  ESA European Astronaut Centre, I developed an AI-driven tool to assist astronauts in the field. In order to predict the mineral composition of a given rock based on its visible and near-infrared (VNIR) spectra, a first CNN was trained and optimized based on a dataset of VNIR spectra of various minerals, essentially learning to recognize the spectral “fingerprints” of different minerals (like plagioclase, olivine, pyroxene, etc.). This dataset was however quite unbalanced with very few examples for some classes and a lot of NaNs on some spectra. The first challenge was, therefore, to develop a sensible preprocessing pipeline to select relevant spectra, clean them, and rebalance the dataset using techniques such as SMOTE. After this data pipeline was validated, I was able to propose improvements to the best CNN, not only increasing its accuracy but also reducing the number of parameters while maintaining similar performance, an important consideration for embedded systems. I then built a new pipeline inspired by time series classifications using 1D convolution feature extractions combined with a ridge classifier. This technique improved the accuracy of the best CNN by ~15%  and dramatically reduced the variability in predictions (by nearly 90%) when training and testing the same model but splitting the same dataset in different train/val/test sets.. The outcome is an instant identification of the likely mineral type as an astronaut scans a rock, without needing Earth-based analysis. This real-time feedback is crucial for surface operations. It lets the crew quickly prioritize interesting samples (for example, spotting a high-titanium basalt worth returning) and avoid wasting limited time on redundant rocks without having them trained as professional geologists. By blending remote sensing techniques with machine learning, the project exemplifies how AI can enhance human exploration, augmenting astronauts’ abilities to conduct science on the Moon.",
    authors: "<strong>G. Bardi</strong>, I. Drozdovsky",  
    venue: "Confidential manuscript at European Astronaut Centre (ESA), 2022", 
    links: [],
    img: "images/esa-1000.webp"
  },
  { 
    id: "isu", 
    title: "From Spacecraft to Habitat: Starship HLS", 
    summary: "Feasibility study to convert HLS into a long‑term lunar habitat, covering structural, life‑support, human‑factors and ops considerations.",
    inst: "INTERNATIONAL SPACE UNIVERSITY (ISU)", 
    subInst: "ISU · Team project report & paper, IAC 2021 · 18,700+ reads on ResearchGate",
    icon: "https://media.giphy.com/media/l0HlQXlQ3nHyLMvte/giphy.gif", 
    body: "Starship",
    desc: "Performed a comprehensive systems engineering study on repurposing SpaceX’s Starship Human Landing System (HLS) as a permanent lunar habitat. This concept study examined how the Starship HLS, originally designed to transport crew to the Moon, could be converted into a long-term living and research facility on the lunar surface. We analyzed structural modifications, life support and environmental control upgrades, radiation shielding strategies, crew habitability and psychology factors, and operational logistics needed to sustain a Moon base using a landed Starship as the core module.",
    extendedDesc: "This project, conducted at International Space University’s (ISU) Space Studies Program, tackled the challenge of establishing a permanent habitat on the Moon. Inspired by multiple NASA concepts of reusing past structures into new ones, such as Skylab, we developed the first concept of reusing the Starship Human Landing System (HLS) for that purpose.<br><br><strong>Structures</strong>: the team assessed the engineering changes required to turn a Starship HLS into a habitat, including reinforcing the pressure vessel for multi-year use, adding insulation, and integrating airlocks and modules for mobility.<br><br><strong>Life support</strong>: we designed an Environmental Control and Life Support System (ECLSS) that could be retrofitted into the vehicle’s large interior, providing air recycling, water purification, and temperature control for a crew of several astronauts over months.<br><br><strong>Radiation</strong>: we evaluated shielding options, such as lining sections of the Starship with water or packing lunar regolith against its hull, to protect inhabitants from solar flares and cosmic rays.<br><br><strong>Human factors</strong>: the layout placed crew quarters, workspaces, and exercise areas in the Starship’s voluminous upper stage. We also considered psychological well-being (lighting, color, privacy, communications) for occupants during isolation.<br><br><strong>Operations</strong>: the study detailed how many launches would be necessary in total, and new concepts of autonomous rovers to perform the transformation, such as reusing its propulsion tanks and structures for storage or scientific spaces.<br><br><strong>Outcome</strong>: the scale of this concept is ambitious, a ~100-ton spacecraft repurposed as a Moon base, but our analysis showed it is technically feasible and could jump-start a sustainable human presence on the Moon. Presented to the international space engineering community, the study highlighted an original solution: leveraging a lander (Starship HLS) as ready-made infrastructure for lunar settlement, potentially saving cost and time in humanity’s return to the Moon.<br><br><strong>In the press</strong><span class='press-row'><span class='press-fig'><a href='images/isu-press-tweet.webp' target='_blank' rel='noopener' title='Open full size'><img src='images/isu-press-tweet.webp' width='900' height='1225' loading='lazy' alt='Elon Musk resharing a post presenting the ISU lunar base proposal'></a><span class='press-cap'>Elon Musk resharing a post that presents the proposal, 9 February 2026. 5.3M views, 57K likes.</span></span><span class='press-fig'><a href='images/isu-press-reads.webp' target='_blank' rel='noopener' title='Open full size'><img src='images/isu-press-reads.webp' width='762' height='694' loading='lazy' alt='ResearchGate reads per year, rising from 2021'></a><span class='press-cap'>ResearchGate reads per year across the whole profile. Roughly 90% of them come from the two papers on this lunar base concept. Gold is reads, blue is full-text reads.</span></span></span>",
    authors: "A. Abdin*, <strong>G. Bardi*</strong>, S. Monat*, et al. - *equal contribution ", 
    venue: "International Astronautical Congress 2021",
    links: [{t: "Go to website: full report, executive summary and paper", u: "https://starship1.onuniverse.com/"},
            {t: "Read the paper on ResearchGate", u: "https://www.researchgate.net/publication/356285358_Solutions_for_Construction_of_a_Lunar_Base_A_Proposal_to_Use_the_SpaceX_Starship_as_a_Permanent_Habitat"}],
    img: "images/ISU-starship-1000.webp"
  },
  
  { 
    id: "hwo", 
    title: "Habitable Worlds Observatory: AI/ML", 
    summary: "As part of the HWO AI working group, I contributed to the design of ML tools across two tracks: (1) enhancing mission design & operations and (2) models and tools for processing/analysis of observational data.",
    inst: "NASA JET PROPULSION LABORATORY", 
    subInst: "NASA JPL · Abstract, AGU 2024 · Dr. Thomas Lu",
    icon: "https://picsum.photos/seed/hwo/400/300", 
    body: "HWO",  // Linked to HWO satellite
    desc: "Contributing to NASA’s next flagship exoplanet mission, the Habitable Worlds Observatory, through participation in the AI and ML working group for mission operations, and data analysis. This work explores how intelligent algorithms can optimize many capabilities of the HWO including observation schedules, automate telescope operations, and enhance analysis of faint exoplanet signals, addressing the grand challenge of detecting biosignatures on distant Earth-like planets.",
    extendedDesc: "As part of HWO development, early stage working groups have been constituted including on AI. As part of several AI working groups, I contributed to investigating machine learning strategies to support different capabilities of this future flagship telescope. On the mission operations side, we thought of how  AI could improve planners to autonomously schedule observations and calibrations, making real-time decisions to maximize the telescope’s productivity. For data analysis, we analyzed the possibility of having  ML models to sift through vast astronomical datasets and identify spectral or imaging clues indicative of exoplanets and potential biosignatures. The context is analogous to what the James Webb Space Telescope achieved, but HWO aims even further: directly imaging Earth-sized exoplanets in the habitable zone, which pushes the limits of sensitivity and data volume. AI tools will help isolate exoplanet light from overwhelming starlight, using advanced signal processing and anomaly detection to spot atmospheric biomarkers. We also contributed to a community white paper outlining how AI can assist in HWO’s mission architecture and science workflows. By embedding AI into this flagship’s design from the start, the project exemplifies how autonomous systems and human scientists can collaborate to accelerate discovery. The HWO AI/ML effort is thus paving the way for more efficient, insightful exoplanet exploration, potentially transforming how we search for life beyond our solar system.",
    authors: "V. Da Poian, U. Rebbapragada, <strong>G. Bardi</strong>, et al.", 
    venue: "AGU 2024", 
    links: [{t: "Link to AGU abstract", u: "https://www.nasa.gov/"}],
    img: "images/hwo-1000.webp"
  },
  { 
    id: "megsai", 
    title: "MEGS‑AI: EUV from AIA", 
    summary: "Team project to learn EUV spectral irradiance proxies from SDO/AIA images when direct spectrograph coverage is unavailable.",
    inst: "FRONTIER DEVELOPMENT LAB (FDL)",  
    subInst: "FDL · Oral presentation, AGU 2024 · Dr. Andrés Muñoz, Dr. R Jarolim, Dr. B Tremblay",
    icon: "https://picsum.photos/seed/megsai/400/300", 
    body: "Mars",  // Linked to Mars
    desc: "Contributed to a deep learning model (“MEGS-AI”) that estimates the Sun’s full extreme ultraviolet (EUV) spectral irradiance using only images from the Solar Dynamics Observatory’s AIA camera. MEGS-AI bridges gaps when direct EUV spectrometers are offline or unavailable by reconstructing hidden spectral data from imaging. This capability helps provide continuous monitoring of solar irradiance  critical to space weather understanding and preserving assets in space.",
    extendedDesc: "This project addressed a key space weather challenge: improving the predictions of solar EUV flux in wavelength bands that aren’t directly measured at all times. By adapting the datasets and testing new architectures, we trained new neural networks, such as KANs (Kolmogorov-Arnold Networks), on historical data where both imaging and spectral readings were available, learning the complex mapping from 2D solar images to full spectral irradiance curves. The model ingests multi-band ultraviolet images from SDO/AIA (Atmospheric Imaging Assembly) instruments and outputs an estimated spectrum (e.g. data the EUV sensors like SDO/EVE would provide). By capturing correlations between the sun’s visible coronal structures and its emitted spectrum, our approach can fill in missing data during instrument outages or when only imagers are active. MEGS-AI (Machine-learning EUV Global Spectrum from AIA) employs deep learning architectures to achieve high accuracy, and it continues to improve as more labeled data (image-spectrum pairs) are accumulated. Using previous project SuNeRF to provide estimations of images of the Sun seen from the surface of Mars, MEGS-AI can then provide predictions of the full irradiance spectrum that can be validated against measurements performed by MAVEN (Mars Atmosphere and Volatile EvolutioN) probe. This work can  offer a real-time proxy for solar irradiance, which is a key input for models of Earth’s ionosphere, satellite drag calculations, and radiation dose forecasting for astronauts. In essence, this project aims at  demonstrating how AI can act as a virtual sensor in space science, augmenting physical instruments and ensuring robustness in crucial space weather data streams.",
    authors: "<strong>G. Bardi</strong>, B. Isola, R. Jarolim, et al.", 
    venue: "AGU 2024 · FDL 2024",
    links: [{t: "Accepted for oral presentation - link to abstract", u: "https://fdl.ai/"}],
    img: "images/megsai-1000.webp"
  },
  { 
    id: "sunerfs", 
    title: "SuNeRFs: 4D Solar Corona", 
    summary: "Team effort to reconstruct time‑varying 3D density and temperature of the corona using a NeRF‑style approach.",
    inst: "FRONTIER DEVELOPMENT LAB (FDL)",  
    subInst: "FDL · Interactive presentation, AGU 2024 · Dr. Andrés Muñoz, Dr. R Jarolim, Dr. B Tremblay",
    icon: "https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/giphy.gif", 
    body: "Sun",  // Linked to Sun
    desc: "Contributed to the development of Neural Radiance Field (NeRF) techniques to reconstruct a time-varying 3D model of the Sun’s corona from multi-viewpoint imagery. This deep learning approach captures the evolving density and temperature structure of the solar corona, enabling new scientific approximations  of solar characteristics. By creating a dynamic, volumetric map of the Sun’s atmosphere, the project provides researchers with unprecedented insight into the drivers of space weather.",
    extendedDesc: "In this interdisciplinary heliophysics project (part of NASA’s FDL AI accelerator), we built on top of the existing first 3D model of the sun (SuNeRF) leveraging NeRF technique typically  used for photorealistic scene reconstruction. This model  combines images from multiple spacecrafts (e.g. SDO/AIA and STEREO) to feed a neural network that learns a volumetric representation of the solar corona. The resulting “SuNeRF” model is a four-dimensional dataset (3D space + time) that shows values of emission and absorption in the sun . Technically, the neural network encodes the physics of light transport through glowing plasma, allowing it to infer hidden structures between observed viewpoints. The reconstructed output can be rendered from any angle, providing scientists estimations of visualizations not observed at a given time or never observed before. We contributed to improve this model by adding more physics into the model to predict not only emission and absorption but temperature and density as more useful insights for scientists. This original application of NeRF to solar physics opens the door for AI-driven models in space science ultimately improving our knowledge of the sun and coronal mass ejections that can affect satellites and power grids.",
    authors: "B. Isola, <strong>G. Bardi</strong>, R. Jarolim, et al.", 
    venue: "AGU 2024 · FDL 2024",
    links: [{t: "Accepted for interactive presentation - link to abstract", u: "https://fdl.ai/"}],
    img: "images/SUNERF-1000.webp"
  }
];

const ABOUT_ME = {
  id: "about",
  title: " Gautier Bardi de Fourtou",
  inst: "Massachusetts Institute of Technology · NASA Jet Propulsion Laboratory",
  desc: "Researcher at the intersection of AI and Space Technology, developing innovative solutions for space exploration and Earth observation.",
  extendedDesc: "I'm a PhD student at MIT AeroAstro, advised by Dr. Dava Newman and Dr. Daniel Varon. My interests sit at the intersection of artificial intelligence and space exploration, from remote sensing and Earth observation to autonomy for planetary exploration.<br><br>I've worked on projects spanning mineral classification from VNIR spectra at ESA European Astronaut Centre to physics-informed machine learning for lunar rover motion prediction at NASA JPL. Also at JPL I developed computer vision to detect internal waves in SWOT ocean imagery, work that earned a JPL Spotlight Technology Award. At Frontier Development Lab I contributed to Lunar-FM, the first AI foundation model for Moon exploration.<br><br>I'm an AI and Aerospace Engineer with an industry background in software and test engineering. I also hold a second Master's specialized in Artificial Intelligence from Mines Paris / PSL University. My research combines deep learning, computer vision, physics-informed machine learning and systems engineering to solve complex challenges in space science and exploration.",
  // authors: "<strong>PhD Candidate in AI for Space</strong>",
  subsections: [
    {
      title: "Selected Talks & Presentations",
      items: [
        "ICLR 2026 · LunarFM: a multimodal representation of the Moon’s surface",
        "AGU 2024 · Oral: MEGS‑AI; From Space to Sea",
        "IAC 2024 · Interactive: Physics‑informed twins for lunar rovers",
        "Invited · Southwest Research Institute (SWRI): SWOT ML",
        "Invited · NASA Johnson Space Center · ROI Lab"
      ]
    },
    {
      title: "Awards",
      items: [
        "NASA JPL Spotlight Technology Award: computer vision for SWOT internal waves (2024)",
        "ESA · CNES Fellowship: International Space University Space Studies Program (2021)",
        "Airbus Innovation Awards: HMI & multi‑agent software (2014, 2015)"
      ]
    }
  ],
  links: [
    // {t: "CV/Resume", u: "#"},
    // {t: "Research Portfolio", u: "#"},
    {t: "Contact", u: "https://www.linkedin.com/in/bardi242/"}
  ],
  img: "images/headshot.jpg"
};

function groupPublications() {
  const grouped = {};
  PUBS.forEach(pub => {
    if (!grouped[pub.inst]) {
      grouped[pub.inst] = [];
    }
    grouped[pub.inst].push(pub);
  });
  return grouped;
}

function renderPublications() {
  let firstTwo = 0;   // the two figures in view on arrival load at once, the rest in stage 3
  const pubsList = document.getElementById('pubsList');
  const grouped = groupPublications();
  
  pubsList.innerHTML = '';
  
  Object.entries(grouped).forEach(([institution, pubs]) => {
    const instDiv = document.createElement('div');
    instDiv.className = 'institution-group';
    
    const instTitle = document.createElement('div');
    instTitle.className = 'institution-title';
    instTitle.textContent = institution;
    instDiv.appendChild(instTitle);
    
    pubs.forEach(pub => {
      const card = document.createElement('div');
      card.className = 'pub-card';
      card.dataset.id = pub.id;
      card.dataset.body = pub.body;
      
      let linksHTML = '';
      if (pub.links && pub.links.length > 0) {
        linksHTML = '<div class="pub-links pub-chips">' +
          pub.links.map(l => `<a href="${l.u}" target="_blank" rel="noopener" title="${l.t}" onclick="event.stopPropagation()">${linkLabel(l)}</a>`).join('') + '</div>';
      }
      const where = whereLine(pub);
      
      card.innerHTML = `
        <div class="pub-image">
          <img ${firstTwo++ < 2
              ? `src="${pub.img}" srcset="${window.imgSrcset(pub.img)}" fetchpriority="high"`
              : `data-src="${pub.img}" data-srcset="${window.imgSrcset(pub.img)}"`} sizes="(max-width: 900px) 100vw, (max-width: 1200px) 200px, 250px" alt="${pub.title}" onerror="this.onerror=null;this.srcset='';this.src=window.PLACEHOLDER_IMG"/>
        </div>
        <div class="pub-content">
          <div class="pub-header">
            <div class="pub-title">${pub.title}</div>
            <div class="pub-inst">${pub.inst}</div>
            ${where ? `<div class="pub-subinst pub-where">${where}</div>` : ''}
          </div>
          <div class="pub-desc">${pub.summary || pub.desc}</div>
          ${linksHTML}
        </div>
      `;
      
      card.addEventListener('click', () => {
        // Exit Moon surface view when clicking a publication
        if (moonSurfaceActive) {
          moonSurfaceActive = false;
        restoreSimState();
          document.getElementById('moonSurface').classList.remove('active');
        MoonMission.hideMission();
        }
        
        showDetail(pub);
        
        let zoomTarget = pub.body;
        const bodyInfo = bodyData.find(b => b.name === pub.body);
        if (!bodyInfo) {
          const objectInScene = bodyData.find(b => b.body === pub.body);
          if (objectInScene) {
            zoomTarget = objectInScene.name;
          }
        }
        
        if (zoomTarget) {
          zoomToBody(zoomTarget);
        }
      });
      
      // Disable hover effects on mobile
      if (!isMobileDevice) {
        card.addEventListener('mouseenter', () => {
          card.classList.add('highlighted');
          
          let objectToHighlight = pub.body;
          const objectInScene = bodyData.find(b => b.body === pub.body && b.name !== pub.body);
          if (objectInScene) {
            objectToHighlight = objectInScene.name;
          }
          
          if (objectToHighlight) {
            highlightBody(objectToHighlight);
          }
        });
        
        card.addEventListener('mouseleave', () => {
          card.classList.remove('highlighted');
          
          let objectToUnhighlight = pub.body;
          const objectInScene = bodyData.find(b => b.body === pub.body && b.name !== pub.body);
          if (objectInScene) {
            objectToUnhighlight = objectInScene.name;
          }
          
          if (objectToUnhighlight) {
            unhighlightBody(objectToUnhighlight);
          }
        });
      }
      
      instDiv.appendChild(card);
    });
    
    pubsList.appendChild(instDiv);
  });
}

function showDetail(item) {
  const detailView = document.getElementById('detailView');
  const detailImageContainer = document.getElementById('detailImageContainer');
  const detailImg = document.getElementById('detailImg');
  const detailTitle = document.getElementById('detailTitle');
  const detailInst = document.getElementById('detailInst');
  const detailSubInst = document.getElementById('detailSubInst');
  const detailDesc = document.getElementById('detailDesc');
  const detailAuthors = document.getElementById('detailAuthors');
  const detailVenue = document.getElementById('detailVenue');
  const detailSubsections = document.getElementById('detailSubsections');
  const detailLinks = document.getElementById('detailLinks');
  const detailHeaderTitle = document.getElementById('detailHeaderTitle');
  
  // Track publication views
  if (window.goatcounter) {
    window.goatcounter.count({
      path: '/publication/' + item.id,
      title: 'Publication: ' + item.title,
      event: true
    });
  }
  
  // Mobile: Ensure animation stays at fixed reduced size when opening detail view
  if (isMobileDevice) {
    const leftPanel = document.getElementById('leftPanel');
    const rightPanel = document.querySelector('.right');
    if (leftPanel && rightPanel) {
      leftPanel.classList.remove('expanded');
      // height comes from CSS (demo/mobile.css: 40vh, and the fullscreen
      // class). Writing it inline here fought that rule and forced it to be
      // !important just to be seen.
      leftPanel.style.height = '';
      leftPanel.style.minHeight = '';
      rightPanel.classList.remove('expanded', 'shrunk');
      rightPanel.style.maxHeight = '';
      
      // Force canvas resize
      if (typeof onWindowResize === 'function') {
        onWindowResize();
        setTimeout(() => onWindowResize(), 50);
        setTimeout(() => onWindowResize(), 100);
      }
    }
  }
  
  // Centre on the related object. This used to pause the sim too, which read
  // as a broken page rather than a considerate one: the pause also gates
  // MoonMission.stepRover (the `isAnimating && !pausedPlanets` guard further
  // down), so opening VIPER's publication left every drive button dead. And
  // tapping VIPER runs enterRoverMode() first and showDetail() second, so the
  // pause landed last and undid the forced play. cameraFollowTarget re-reads
  // the body's position every frame, so there is nothing to freeze for.
  if (item.body && item.id !== 'about') {
    zoomToBody(item.body);
  }
  
  if (item.id === 'about') {
    detailImageContainer.classList.add('about-image');
  } else {
    detailImageContainer.classList.remove('about-image');
  }
  
  // sizes/srcset before src, so the browser picks the variant on the first pass
  // rather than fetching the 1000w fallback and then correcting itself.
  // imgAnimated wins here when present: it is too heavy for the list, but this
  // is the only view large enough to read it.
  detailImg.sizes = '(max-width: 800px) 75vw, 500px';
  detailImg.srcset = item.imgAnimated ? '' : window.imgSrcset(item.img);
  detailImg.src = item.imgAnimated || item.img;
  detailImg.onerror = function() {
    this.onerror = null;
    this.srcset = '';
    this.src = window.PLACEHOLDER_IMG;
  };
  
  detailTitle.textContent = item.title;
  detailInst.innerHTML = item.inst;
  detailSubInst.innerHTML = item.subInst || '';
  detailSubInst.style.display = item.subInst ? 'block' : 'none';
  
  // Unified logic for both Mobile and Desktop:
  // Show extended description if available, otherwise fallback to short description.
  const detailExtendedDesc = document.getElementById('detailExtendedDesc');
  
  // Lead: the short summary (the classic portfolio's, or the card text).
  // Body: the long text when there is one. Without a long text the summary
  // already says it all, so the body stays empty rather than repeating it.
  const lead = item.summary || item.desc || '';
  document.getElementById('detailLead').innerHTML = lead;
  detailDesc.innerHTML = item.extendedDesc || (item.summary ? item.desc : '') || '';
  document.getElementById('detailFacts').innerHTML = factsFor(item)
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  
  // Ensure the secondary "extended" block is hidden/empty to prevent duplication
  if (detailExtendedDesc) {
    detailExtendedDesc.innerHTML = '';
    detailExtendedDesc.style.display = 'none';
  }
  
  detailAuthors.innerHTML = item.authors ? '<strong>Authors:</strong> ' + item.authors : '';
  detailVenue.innerHTML = item.venue ? '<strong>Venue:</strong> ' + item.venue : '';
  detailHeaderTitle.textContent = item.id === 'about' ? 'About Me' : 'Publication Details';
  
  // Handle subsections (for About Me)
  detailSubsections.innerHTML = '';
  if (item.subsections && item.subsections.length > 0) {
    item.subsections.forEach(subsection => {
      const subDiv = document.createElement('div');
      subDiv.className = 'detail-subsection';
      
      const title = document.createElement('h4');
      title.textContent = subsection.title;
      subDiv.appendChild(title);
      
      const list = document.createElement('ul');
      subsection.items.forEach(itemText => {
        const li = document.createElement('li');
        li.textContent = itemText;
        list.appendChild(li);
      });
      subDiv.appendChild(list);
      
      detailSubsections.appendChild(subDiv);
    });
  }
  
  let linksHTML = '';
  if (item.links && item.links.length > 0) {
    linksHTML = item.links.map(l => `<a href="${l.u}" target="_blank" rel="noopener" title="${l.t}">${linkLabel(l)}</a>`).join('');
  }
  detailLinks.innerHTML = linksHTML;
  detailLinks.classList.add('pub-chips');
  setProjectParam(item.id);
  
  // Shrink left panel to 30% when showing detail.
  // Desktop only. `flex: 0 0 30%` means 30% of the WIDTH in the desktop row
  // layout, but mobile stacks the panels in a column, where flex-basis is the
  // HEIGHT — resolved against an auto-height parent it falls back to the
  // content size, i.e. whatever pixel height renderer.setSize last wrote onto
  // the canvas. After a full-screen map that is 100vh, so opening a
  // publication left the map filling the screen with no way back.
  const leftPanel = document.getElementById('leftPanel');
  // not once the visitor has set the split by dragging the divider (layout.js)
  if (leftPanel && !isMobileDevice && !window.__layout.pinned) {
    leftPanel.style.flex = '0 0 30%';
    updateImageSizes(70);
    // Call resize multiple times during transition to prevent black band
    requestAnimationFrame(() => {
      onWindowResize();
      setTimeout(() => onWindowResize(), 50);
      setTimeout(() => onWindowResize(), 100);
      setTimeout(() => onWindowResize(), 150);
      setTimeout(() => onWindowResize(), 200);
      setTimeout(() => onWindowResize(), 300);
      setTimeout(() => onWindowResize(), 350);
    });
  }
  
  detailView.classList.add('active');
}

function showAbout() {
  showDetail(ABOUT_ME);
}

let LEGEND_DEFAULT_HTML = null;
document.addEventListener('DOMContentLoaded', () => {
  const legend = document.getElementById('legendText');
  if (legend) LEGEND_DEFAULT_HTML = legend.innerHTML;
});

const ROVER_HELP_HTML = `
  <div style="text-align:justify; line-height:1.6;">
    <div style="font-size:13px; font-weight:700; color:#cfe2ff; margin-bottom:12px; text-align:center;">Driving VIPER</div>
    <div style="margin-bottom:1px;">• Arrow keys: ↑ forward · ↓ backward · ← → steer. Hold Spacebar for a speed boost.</div>
    <div style="margin-bottom:1px;">• Collect the 15 rock samples scattered across the regolith. The HUD tracks your progress.</div>
    <div style="margin-bottom:1px;">• Play and 6x speed are selected for you automatically. If VIPER is not moving, press the play button in the bottom bar and pick a higher speed to go faster.</div>
    <div style="margin-bottom:1px;">• Drag to orbit the camera around the rover.</div>
    <div style="margin-bottom:7px;">• EXIT MISSION returns to the Moon view. Clicking Earth in the sky returns to the solar system.</div>
    <div style="text-align:center; color:var(--accent); font-size:11px; font-weight:bold;">(Click anywhere on this panel to close)</div>
  </div>`;

function toggleHelp() {
    const legend = document.getElementById('legendText');
    if (isMobileDevice) {
        legend.classList.toggle('visible');
    } else {
        // opening: show driving instructions in rover mode, otherwise the
        // whole-animation guide; never stale text from a previous mode
        if (!legend.classList.contains('active')) {
            legend.innerHTML = (roverPOVMode && moonSurfaceActive)
              ? ROVER_HELP_HTML
              : (LEGEND_DEFAULT_HTML || legend.innerHTML);
        }
        legend.classList.toggle('active');
    }
}

let currentFontScale = 1.0;
function changeTextSize(delta) {
  currentFontScale = Math.max(0.7, Math.min(1.5, currentFontScale + delta));
  document.documentElement.style.setProperty('--detail-font-scale', currentFontScale);
}

function hideDetail() {
  const detailView = document.getElementById('detailView');
  detailView.classList.remove('active');
  setProjectParam(null);
  
  // Resume animation when closing detail
  if (pausedPlanets) {
    pausedPlanets = false;
    document.getElementById('btnPause').className = 'is-pause';
  }
  
  // Mobile: Ensure animation stays at fixed reduced size when closing detail
  if (isMobileDevice) {
    const leftPanel = document.getElementById('leftPanel');
    const rightPanel = document.querySelector('.right');
    if (leftPanel && rightPanel) {
      leftPanel.classList.remove('expanded');
      // height comes from CSS (demo/mobile.css: 40vh, and the fullscreen
      // class). Writing it inline here fought that rule and forced it to be
      // !important just to be seen.
      leftPanel.style.height = '';
      leftPanel.style.minHeight = '';
      rightPanel.classList.remove('expanded', 'shrunk');
      rightPanel.style.maxHeight = '';
      
      // Force canvas resize
      if (typeof onWindowResize === 'function') {
        onWindowResize();
        setTimeout(() => onWindowResize(), 50);
        setTimeout(() => onWindowResize(), 100);
      }
    }
  } else {
    // Desktop: Restore left panel to 45% when closing detail
    const leftPanel = document.getElementById('leftPanel');
    if (leftPanel && !isMobileDevice && !window.__layout.pinned) {
      leftPanel.style.flex = '0 0 35%';
      updateImageSizes(55);
      // Call resize multiple times during transition to prevent black band
      requestAnimationFrame(() => {
        onWindowResize();
        setTimeout(() => onWindowResize(), 50);
        setTimeout(() => onWindowResize(), 100);
        setTimeout(() => onWindowResize(), 150);
        setTimeout(() => onWindowResize(), 200);
        setTimeout(() => onWindowResize(), 300);
        setTimeout(() => onWindowResize(), 350);
      });
    }
  }
  
  // Exit Moon surface view when closing detail
  if (moonSurfaceActive) {
    moonSurfaceActive = false;
        restoreSimState();
    document.getElementById('moonSurface').classList.remove('active');
        MoonMission.hideMission();
  }
  
  document.querySelectorAll('.pub-card').forEach(card => {
    card.classList.remove('highlighted');
  });
}

function highlightPublication(bodyName) {
  const cards = document.querySelectorAll('.pub-card');
  
  cards.forEach(card => {
    if (card.dataset.body === bodyName) {
      card.classList.add('highlighted');
    } else {
      card.classList.remove('highlighted');
    }
  });
}

function eachEmissiveMaterial(root, fn) {
  const seen = new Set();
  root.traverse(node => {
    if (node.material && node.material.emissive && !seen.has(node.material)) {
      seen.add(node.material);
      fn(node.material);
    }
  });
}

function rememberEmissive(m) {
  if (!m.userData._origEmissive) {
    m.userData._origEmissive = { hex: m.emissive.getHex(), intensity: m.emissiveIntensity };
  }
}

function restoreEmissive(m) {
  if (m.userData._origEmissive) {
    m.emissive.setHex(m.userData._origEmissive.hex);
    m.emissiveIntensity = m.userData._origEmissive.intensity;
  }
}

function highlightBody(bodyName) {
  const body = bodies[bodyName] || (bodyName === 'Sun' ? sun : null);
  if (!body) return;

  const mesh = body.mesh || body;
  if (PlanetsReal.setHighlight(mesh, true)) return;
  eachEmissiveMaterial(mesh, m => {
    rememberEmissive(m);
    m.emissive.setHex(0xffffff);
    m.emissiveIntensity = 0.3;
  });
}

function unhighlightBody(bodyName) {
  const body = bodies[bodyName] || (bodyName === 'Sun' ? sun : null);
  if (!body) return;

  const mesh = body.mesh || body;
  if (PlanetsReal.setHighlight(mesh, false)) return;
  eachEmissiveMaterial(mesh, restoreEmissive);
}

function getCurrentViewTarget() {
  // Calculate where the camera is currently looking
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);
  const distance = 100; // Look ahead distance
  return camera.position.clone().add(direction.multiplyScalar(distance));
}

// Resizable panels - disabled on mobile
const resizer = document.getElementById('resizer');
const leftPanel = document.getElementById('leftPanel');
let isResizing = false;

if (!isMobileDevice && resizer) {
  // Pointer events, not mouse events: a phone set to "Desktop site" gets this
  // layout (the UA sniff above is false there) but never emits mousedown/
  // mousemove during a touch drag, so the divider could not be moved at all.
  // pointerdown covers mouse, touch and pen identically.
  // A TOUCH drag gets the live treatment below; a mouse takes the original
  // path unchanged, so the laptop behaves exactly as it always has.
  //
  // Two things made the divider feel dead under a finger:
  //
  // 1. `.left` carries `transition: flex 0.3s ease` (main.css:175). Every
  //    move event starts a fresh 300ms ease toward the new width and the
  //    next event restarts it, so the bar is forever animating toward where
  //    the finger WAS, never where it is. A mouse fires often enough to hide
  //    this; a touch drag does not. It is the same transition that made a
  //    divider drag look completely broken under a headless probe.
  // 2. The panel therefore keeps resizing for 300ms AFTER the last move, and
  //    cinematic.js:167 has a ResizeObserver on #leftPanel that reallocates
  //    the composer and five bloom mip levels on every frame it changes.
  //    Dropping the transition ends that tail as well as the lag.
  //
  // What stays per-event is one style write, which is what makes the bar
  // track the finger. What moves to one-per-frame is the expensive pair:
  // renderer.setSize() reallocates the drawing buffer, and updateImageSizes()
  // re-queries every .pub-image and writes two styles to each.
  let liveDrag = false;
  let dragRaf = 0;
  let dragPct = 0;
  // Every pointer type now takes the live path. The mouse used to keep the
  // original one (flex transition on, a full onWindowResize per move event),
  // and that is what lagged on a laptop: each move restarted the 0.3 s ease,
  // so the panel kept resizing for 300 ms after the hand stopped, and every
  // one of those frames reallocated the GPU buffers. The canvas itself is no
  // longer resized here: the ResizeObserver's panelResized() fits the camera
  // each frame and reallocates once the drag settles.
  const dragFrame = () => {
    dragRaf = 0;
    updateImageSizes(100 - dragPct);
  };

  resizer.addEventListener('pointerdown', e => {
    isResizing = true;
    liveDrag = true;
    leftPanel.style.transition = 'none';
    document.body.style.cursor = 'col-resize';
    // capture keeps the drag alive if the finger slides off the 12px strip.
    // It throws if the pointer is already gone, which must not abort the drag.
    try { resizer.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault();
  });

  document.addEventListener('pointermove', e => {
    if (!isResizing) return;
    e.preventDefault();
    const newWidth = (e.clientX / window.innerWidth) * 100;
    if (newWidth > 15 && newWidth < 75) {
      leftPanel.style.flex = `0 0 ${newWidth}%`;
      dragPct = newWidth;
      window.__layout.pin();   // the split is the visitor's from now on
      if (!dragRaf) dragRaf = requestAnimationFrame(dragFrame);
    }
  });

  document.addEventListener('pointerup', () => {
    if (isResizing) {
      isResizing = false;
      if (liveDrag) {
        // land on the final width once, then hand the 0.3s ease back so the
        // mobile chevron and everything else animate as before
        if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
        dragFrame();
        leftPanel.style.transition = '';
        liveDrag = false;
      }
      document.body.style.cursor = '';
      // land the buffers on the final width at once rather than after the
      // 150 ms settle (the four staggered calls that were here are not needed
      // now that the canvas is CSS-sized and the observer follows the panel)
      onWindowResize();
    }
  });
}

// One "where · what" line for a card, built only from the project's own
// subInst: its first two segments that are not a person (people are listed
// in the detail view's fact sheet). No new wording is introduced.
function whereLine(pub) {
  if (!pub.subInst) return '';
  return pub.subInst.split(' · ')
    .filter(seg => !/^Dr\.?\s/.test(seg.trim()))
    .slice(0, 2).join(' · ');
}

// The fact sheet beside a project's text, built only from its own fields:
// subInst's first segment is where, its "Dr." segments are the people it
// was done with, and the rest are details (format, status). Nothing is
// worded anew; a row with nothing to say is left out.
function factsFor(item) {
  const segs = (item.subInst || '').split(' · ').map(x => x.trim()).filter(Boolean);
  const people = segs.filter(x => /^Dr\.?\s/.test(x));
  const rest = segs.filter(x => !/^Dr\.?\s/.test(x));
  const where = rest[0] || item.inst;
  // drop a detail that only restates the venue ("ICLR 2026 Workshop
  // FM4Science" beside "ICLR 2026 Workshop on Foundation Models…"): same
  // first two words
  const lead2 = x => x.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).join(' ');
  const details = rest.slice(1)
    .filter(x => !item.venue || lead2(x) !== lead2(item.venue))
    .join(' · ');
  return [
    ['Where', where],
    ['Venue', item.venue],
    ['Details', details],
    ['Team', item.authors],
    ['With', people.join(', ')],
  ].filter(([, v]) => v);
}

// Short chip label for a link; the full original text stays as its tooltip.
function linkLabel(l) {
  const u = l.u || '';
  if (/agu\.confex\.com/.test(u)) return 'Abstract';
  if (/openreview\.net/.test(u)) return 'Paper';
  if (/arxiv\.org/.test(u)) return 'arXiv';
  if (/researchgate\.net/.test(u)) return 'ResearchGate';
  if (/full paper/i.test(l.t)) return 'Full paper';
  if (/lab page/i.test(l.t)) return 'Lab page';
  if (/website/i.test(l.t)) return 'Website';
  return l.t;
}

function updateImageSizes(rightPanelPercent) {
  // Prevent this function from setting fixed heights on mobile
  if (isMobileDevice) return; 

  // the figure is the card's draw: the original portfolio's sizes
  const baseWidth = 250;
  const minWidth = 150;
  const maxWidth = 350;
  
  let newWidth = baseWidth * (rightPanelPercent / 67);
  newWidth = Math.max(minWidth, Math.min(maxWidth, newWidth));
  
  document.querySelectorAll('.pub-image').forEach(img => {
    img.style.width = newWidth + 'px';
    img.style.minHeight = (newWidth * 0.75) + 'px';
  });
}

// THREE.JS SETUP
const canvas = document.getElementById('canvas3d');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(50, leftPanel.clientWidth / leftPanel.clientHeight, 0.1, 15000);
// Mobile: Start with the same perspective as expanded view (what user sees after clicking expand)
if (isMobileDevice) {
  camera.position.set(200, 150, 200); // Match expanded view perspective
} else {
  camera.position.set(250, 200, 250);
}
camera.lookAt(0, 0, 0);

// Mobile: Double-tap and pinch-to-zoom handlers (after camera initialization)
if (isMobileDevice && canvas) {
  // Double-tap to zoom
  let lastTap = 0;
  let tapTimeout;
  
  canvas.addEventListener('touchend', (e) => {
    // Ending a pinch fires one touchend per finger, milliseconds apart, which
    // this read as a double tap and answered with a 100-unit jump - the zoom
    // that snapped back the moment you let go.
    if (multiTouch) { lastTap = 0; return; }
    const currentTime = new Date().getTime();
    const tapLength = currentTime - lastTap;
    
    if (tapLength < 300 && tapLength > 0) {
      // Double tap: one step closer, every time.
      // It used to toggle - in under 500 units from the Sun, out beyond it -
      // so the same gesture did opposite things depending on where you were,
      // and a second double-tap threw you back out instead of going deeper.
      // The maths here was also a third copy of the zoom, pivoting on
      // getCurrentViewTarget(), a point 100 units IN FRONT of the camera
      // rather than a centre to orbit. camera.js owns the one correct zoom:
      // it pivots on the focused body, floors at its radius and clamps the
      // far end, so double-tap now behaves exactly like the wheel and pinch.
      e.preventDefault();
      clearTimeout(tapTimeout);

      if (window.__cam && window.__cam.zoomBy) window.__cam.zoomBy(0.72);

      lastTap = 0;
    } else {
      lastTap = currentTime;
      tapTimeout = setTimeout(() => {
        lastTap = 0;
      }, 300);
    }
  });
  
  // Pinch-to-zoom: incremental, so it needs only the previous finger spread.
  let pinchPrev = 0;
  
  // True from the moment a second finger lands until every finger is up.
  // Releasing a pinch ends with ONE finger lifting, which the tap handler
  // below read as a tap: it then selected whatever was near and flew the
  // camera there, which is the "jump that zooms back out" after every pinch.
  let multiTouch = false;

  // A pinch is measured frame to frame, so the only state is the last spread.
  // Clearing it whenever the gesture is not exactly two fingers stops the
  // first move after a finger lands or lifts from reading as a huge jump.
  //
  // lastTouchX/Y have to be cleared with it. The one-finger branch below
  // measures its delta against them and only re-anchors when they are 0, so
  // when a pinch ended with one finger still down, that finger's first move
  // was measured against an anchor from before the pinch — the view lurched
  // sideways the moment you let go, which is not something you can undo by
  // dragging back.
  function endGesture() { pinchPrev = 0; lastTouchX = 0; lastTouchY = 0; }

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length >= 2) { e.preventDefault(); multiTouch = true; }
    endGesture();
  }, { passive: false });

  canvas.addEventListener('touchend', endGesture, { passive: false });
  canvas.addEventListener('touchcancel', endGesture, { passive: false });
  
  // Touch interactions: rotate/pan (1 finger if button selected) or tap for object selection
  let lastTouchX = 0, lastTouchY = 0;
  let isTouchInteracting = false;
  let touchStartTime = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let hasMoved = false;
  
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2) {
      // Pinch to zoom, delegated to camera.js's zoomBy so touch and wheel
      // share one pivot. The previous version pivoted on
      // getCurrentViewTarget(), which is a point 100 units IN FRONT of the
      // camera rather than a centre to orbit, so each frame flung the camera
      // backwards - it only ever appeared to zoom out, very fast.
      e.preventDefault();
      const d = Math.hypot(
        e.touches[1].clientX - e.touches[0].clientX,
        e.touches[1].clientY - e.touches[0].clientY
      );
      if (!d) return;
      multiTouch = true;
      if (!pinchPrev) { pinchPrev = d; return; }
      // fingers apart -> ratio < 1 -> closer. GAIN makes the camera cover more
      // ground than the fingers do, because a phone screen is only so wide and
      // 1:1 felt like nothing was happening. The clamp is per frame, so a
      // jumpy touch reading still cannot throw the camera across the system.
      const GAIN = 2.2;
      const step = Math.min(1.6, Math.max(0.62, Math.pow(pinchPrev / d, GAIN)));
      pinchPrev = d;
      if (window.__cam && window.__cam.zoomBy) window.__cam.zoomBy(step);
      return;
    } else if (e.touches.length === 1) {
      // One finger: Rotate or Pan (if button is selected)
      const rotateBtn = document.getElementById('btnRotate');
      const panBtn = document.getElementById('btnPan');
      
      if (rotateBtn && rotateBtn.classList.contains('active')) {
        // Rotate mode
        e.preventDefault();
        isTouchInteracting = true;
        hasMoved = true; // Mark that we've moved
        const touch = e.touches[0];
        
        if (lastTouchX === 0) {
          lastTouchX = touch.clientX;
          lastTouchY = touch.clientY;
          return;
        }
        
        const dx = (touch.clientX - lastTouchX) * 0.005;
        const dy = (touch.clientY - lastTouchY) * 0.005;
        
        const target = getCurrentViewTarget();
        const offset = new THREE.Vector3().subVectors(camera.position, target);
        const r = offset.length();
        
        let sphericalTheta = Math.acos(offset.y / r);
        let sphericalPhi = Math.atan2(offset.z, offset.x);
        
        sphericalPhi -= dx;
        sphericalTheta = Math.max(0.1, Math.min(Math.PI - 0.1, sphericalTheta - dy));
        
        camera.position.x = target.x + r * Math.sin(sphericalTheta) * Math.cos(sphericalPhi);
        camera.position.y = target.y + r * Math.cos(sphericalTheta);
        camera.position.z = target.z + r * Math.sin(sphericalTheta) * Math.sin(sphericalPhi);
        camera.lookAt(target);
        cameraFollowTarget = null;
        
        lastTouchX = touch.clientX;
        lastTouchY = touch.clientY;
      } else if (panBtn && panBtn.classList.contains('active')) {
        // Pan mode
        e.preventDefault();
        isTouchInteracting = true;
        hasMoved = true; // Mark that we've moved
        const touch = e.touches[0];
        
        if (lastTouchX === 0) {
          lastTouchX = touch.clientX;
          lastTouchY = touch.clientY;
          return;
        }
        
        const dx = (touch.clientX - lastTouchX) * 0.5;
        const dy = (touch.clientY - lastTouchY) * 0.5;
        
        const right = new THREE.Vector3();
        const up = new THREE.Vector3();
        camera.getWorldDirection(right);
        right.cross(camera.up).normalize();
        up.copy(camera.up).normalize();
        
        right.multiplyScalar(-dx);
        up.multiplyScalar(dy);
        
        camera.position.add(right);
        camera.position.add(up);
        cameraFollowTarget = null;
        
        lastTouchX = touch.clientX;
        lastTouchY = touch.clientY;
      }
    }
  }, { passive: false });
  
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      lastTouchX = touch.clientX;
      lastTouchY = touch.clientY;
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      touchStartTime = Date.now();
      hasMoved = false;
      isTouchInteracting = false; // Reset - will be set to true if we detect a drag
    }
  }, { passive: false });
  
  canvas.addEventListener('touchend', (e) => {
    if (e.touches.length === 0 && multiTouch) { multiTouch = false; return; }
    // Check if this was a tap (not a drag) - allow object selection
    if (!multiTouch && e.changedTouches.length === 1 && !hasMoved) {
      const touch = e.changedTouches[0];
      const touchDuration = Date.now() - touchStartTime;
      const moveDistance = Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY);
      
      // If it was a quick tap (less than 300ms and less than 10px movement), allow click
      if (touchDuration < 300 && moveDistance < 10) {
        isTouchInteracting = false; // Allow click event to fire
        
        // Get canvas rect for proper coordinate calculation
        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2();
        mouse.x = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((touch.clientY - rect.top) / rect.height) * 2 + 1;
        
        // Handle Moon surface clicks
        if (moonSurfaceActive) {
          raycaster.setFromCamera(mouse, moonCamera);
          const moonClickables = [moonStarship, moonViper, moonLRO, moonEarth].filter(obj => obj);
          const moonHits = raycaster.intersectObjects(moonClickables, true);
          
          if (moonHits.length > 0) {
            let objName = moonHits[0].object.userData.name;
            if (!objName && moonHits[0].object.parent) {
              objName = moonHits[0].object.parent.userData.name;
            }
            if (!objName && moonHits[0].object.parent && moonHits[0].object.parent.parent) {
              objName = moonHits[0].object.parent.parent.userData.name;
            }
            
            if (moonEarth && (moonHits[0].object === moonEarth || moonHits[0].object.parent === moonEarth)) {
              moonSurfaceActive = false;
        restoreSimState();
              document.getElementById('moonSurface').classList.remove('active');
        MoonMission.hideMission();
              const earthPub = PUBS.find(p => p.body === 'Earth');
              if (earthPub) {
                showDetail(earthPub);
                highlightPublication('Earth');
                setTimeout(() => zoomToBody('Earth'), 100);
              }
              hasMoved = false;
              return;
            }
            
            if (objName) {
              const pub = PUBS.find(p => p.body === objName);
              if (pub) {
                showDetail(pub);
                highlightPublication(objName);
              }
            }
            hasMoved = false;
            return;
          }
        }
        
        // Handle solar system clicks
        raycaster.setFromCamera(mouse, camera);
        const clickables = Object.values(bodies).map(b => b.mesh).concat([sun]);
        const hits = raycaster.intersectObjects(clickables, true);

        let bodyName = null;
        if (hits.length > 0) {
          let o = hits[0].object;
          while (o && !(o.userData && o.userData.name)) o = o.parent;
          bodyName = o ? o.userData.name : null;
        }
        if (!bodyName) {
          // A fingertip is ~44px across; ISS, LRO, VIPER and Starship are a
          // few pixels. An exact ray misses them almost every time, which is
          // why they took several taps to select while Earth was effortless.
          // Fall back to the nearest body whose centre is within a finger of
          // the touch.
          const rr = canvas.getBoundingClientRect();
          const px = mouse.x, py = mouse.y;
          let bestD = 44, tmp = new THREE.Vector3();
          for (const [nm, b] of Object.entries(bodies)) {
            if (!b.mesh) continue;
            b.mesh.getWorldPosition(tmp);
            tmp.project(camera);
            if (tmp.z > 1) continue;
            // on screen only, so a body just past the edge is not reachable
            if (tmp.x < -1 || tmp.x > 1 || tmp.y < -1 || tmp.y > 1) continue;
            const dx = (tmp.x - px) * rr.width / 2;
            const dy = (tmp.y - py) * rr.height / 2;
            const d = Math.hypot(dx, dy);
            if (d < bestD) { bestD = d; bodyName = nm; }
          }
        }

        {
          if (bodyName) {
            selectedBody = bodyName;
            const bodyInfo = bodyData.find(b => b.name === bodyName);
            const targetBody = bodyInfo && bodyInfo.body ? bodyInfo.body : bodyName;
            zoomToBody(bodyName);
            const pub = PUBS.find(p => p.body === targetBody);
            if (pub) {
              setTimeout(() => showDetail(pub), 300);
              highlightPublication(targetBody);
            } else {
              hideDetail();
            }
          }
        }
      }
    }
    hasMoved = false;
    endGesture();          // re-anchor, so the next drag starts from scratch
  }, { passive: false });
}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(leftPanel.clientWidth, leftPanel.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice ? 1.5 : 2));

const ambient = new THREE.AmbientLight(0x222244, 0.4);
scene.add(ambient);

const sunLight = new THREE.PointLight(0xfff8e7, 2.8, 2000);
sunLight.position.set(0, 0, 0);
scene.add(sunLight);

// Enhanced starfield
const starsGeo = new THREE.BufferGeometry();
const starsVerts = [];
const starsColors = [];
const starsSizes = [];

// A phone builds this in JS before anything can render: 25 000 iterations of
// three Math.random calls plus an HSL conversion, then a vertex buffer upload,
// and cinematic.js adds three more shells of 9000/4000/900 on top - 38 900
// points in total. The screen is a fraction of a desktop's, and this field is
// muted to 0.35 by cinematic.js anyway, so the count buys far less here.
const STAR_COUNT = document.documentElement.classList.contains('mobile-device')
  ? 10000 : 25000;
for (let i = 0; i < STAR_COUNT; i++) {
  const x = (Math.random() - 0.5) * 4000;
  const y = (Math.random() - 0.5) * 4000;
  const z = (Math.random() - 0.5) * 4000;
  starsVerts.push(x, y, z);
  
  const color = new THREE.Color();
  const colorType = Math.random();
  if (colorType < 0.7) {
    color.setHSL(0.6, 0.2, 0.8 + Math.random() * 0.2);
  } else if (colorType < 0.85) {
    color.setHSL(0.15, 0.3, 0.9);
  } else {
    color.setHSL(0.05, 0.5, 0.95);
  }
  starsColors.push(color.r, color.g, color.b);
  
  starsSizes.push(0.8 + Math.random() * 1.5);
}

starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starsVerts, 3));
starsGeo.setAttribute('color', new THREE.Float32BufferAttribute(starsColors, 3));
starsGeo.setAttribute('size', new THREE.Float32BufferAttribute(starsSizes, 1));

const starsMat = new THREE.PointsMaterial({ 
  size: 1.5,
  vertexColors: true,
  transparent: true,
  opacity: 0.9,
  sizeAttenuation: true
});

const starField = new THREE.Points(starsGeo, starsMat);
scene.add(starField);

// Moon Surface Scene
let moonScene, moonCamera, moonRenderer;
let moonSurfaceActive = false;
let moonStarship, moonViper, moonLRO, moonEarth;

function initMoonSurface() {
  const moonCanvas = document.getElementById('moonSurface');
  
  moonScene = new THREE.Scene();
  moonScene.background = new THREE.Color(0x0a0a0a);
  
  moonCamera = new THREE.PerspectiveCamera(60, leftPanel.clientWidth / leftPanel.clientHeight, 0.1, 5000);
  moonCamera.position.set(8, 5, 15); // Better starting angle
  moonCamera.lookAt(0, 0, 0);
  
  moonRenderer = new THREE.WebGLRenderer({ canvas: moonCanvas, antialias: true });
  moonRenderer.setSize(leftPanel.clientWidth, leftPanel.clientHeight);
  moonRenderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice ? 1.5 : 2));
  
  // Lighting: hard sun at a low angle for long lunar shadows, faint
  // blue earthshine fill. Shadows only exist in this scene.
  moonRenderer.shadowMap.enabled = true;
  moonRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const ambientMoon = new THREE.AmbientLight(0x8899bb, 0.22);
  moonScene.add(ambientMoon);

  const sunLightMoon = new THREE.DirectionalLight(0xfff6e8, 1.55);
  sunLightMoon.position.set(160, 40, 60);
  sunLightMoon.castShadow = true;
  sunLightMoon.shadow.mapSize.set(1024, 1024);
  sunLightMoon.shadow.camera.left = -80;
  sunLightMoon.shadow.camera.right = 80;
  sunLightMoon.shadow.camera.top = 80;
  sunLightMoon.shadow.camera.bottom = -80;
  sunLightMoon.shadow.camera.near = 20;
  sunLightMoon.shadow.camera.far = 420;
  sunLightMoon.shadow.bias = -0.0015;
  moonScene.add(sunLightMoon);
  moonScene.add(sunLightMoon.target);

  // Terrain heightfield + regolith/wheel-track texture + dust (moon-mission.js)
  MoonMission.buildTerrain(moonScene);
  MoonMission.initDust(moonScene);

  // Starship HLS on the pad (ring-weld stainless model)
  const starshipGroup = Spacecraft.buildStarshipHLS();
  starshipGroup.position.set(-15, MoonMission.heightAt(-15, -20), -20);
  starshipGroup.traverse(o => { if (o.isMesh) o.castShadow = true; });
  starshipGroup.userData = { name: 'Starship', type: 'clickable', baseY: MoonMission.heightAt(-15, -20) };
  moonScene.add(starshipGroup);
  moonStarship = starshipGroup;

  // VIPER rover (v2 model with grouser wheels)
  const viperGroup = Spacecraft.buildViper();
  viperGroup.scale.multiplyScalar(2.1);
  viperGroup.position.set(5, MoonMission.heightAt(5, 5), 5);
  viperGroup.traverse(o => { if (o.isMesh) o.castShadow = true; });
  viperGroup.userData.name = 'VIPER';
  viperGroup.userData.type = 'clickable';
  moonScene.add(viperGroup);
  moonViper = viperGroup;

  // LRO overhead (v2 model)
  const lroGroup = Spacecraft.buildLRO();
  lroGroup.scale.multiplyScalar(2.5);
  lroGroup.position.set(-20, 30, -40);
  lroGroup.userData = { name: 'LRO', type: 'clickable' };
  moonScene.add(lroGroup);
  moonLRO = lroGroup;

  // Earthrise: the textured Earth hanging in the black sky
  moonEarth = PlanetsReal.createPlanet({ name: 'Earth', size: 8 });
  moonEarth.position.set(80, 40, -200);
  moonEarth.userData.name = 'Earth';
  moonScene.add(moonEarth);

  // Add collectible moon rocks (only visible in rover POV)
  const moonRocks = [];
  const rockGeo = new THREE.DodecahedronGeometry(0.8, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x666666,
    roughness: 0.95,
    metalness: 0.05,
    emissive: 0x333333,
    emissiveIntensity: 0.05
  });

  for (let i = 0; i < 15; i++) {
    const rock = new THREE.Mesh(rockGeo, rockMat.clone());
    rock.position.x = (Math.random() - 0.5) * 100;
    rock.position.z = (Math.random() - 0.5) * 100;
    rock.position.y = MoonMission.heightAt(rock.position.x, rock.position.z) + 0.3;
    rock.rotation.x = Math.random() * Math.PI;
    rock.rotation.y = Math.random() * Math.PI;
    rock.rotation.z = Math.random() * Math.PI;
    rock.userData = { collected: false, id: i };
    rock.scale.set(1.5 + Math.random() * 0.5, 1.5 + Math.random() * 0.5, 1.5 + Math.random() * 0.5);
    rock.castShadow = true;
    rock.visible = false;  // START HIDDEN
    moonScene.add(rock);
    moonRocks.push(rock);
  }

  // Store rocks globally for collision detection
  window.moonRocks = moonRocks;
  window.rocksCollected = 0;

  // Stars
  const moonStarsGeo = new THREE.BufferGeometry();
  const moonStarsVerts = [];
  for (let i = 0; i < 3000; i++) {
    const x = (Math.random() - 0.5) * 2000;
    const y = Math.random() * 1000;
    const z = (Math.random() - 0.5) * 2000;
    moonStarsVerts.push(x, y, z);
  }
  moonStarsGeo.setAttribute('position', new THREE.Float32BufferAttribute(moonStarsVerts, 3));
  const moonStarsMat = new THREE.PointsMaterial({ size: 1.5, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  const moonStars = new THREE.Points(moonStarsGeo, moonStarsMat);
  moonScene.add(moonStars);

  // Mobile Moon Rotation Logic
  moonCanvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      isDragging = false;
      dragging = true;
      prevX = e.touches[0].clientX;
      prevY = e.touches[0].clientY;
    }
  }, { passive: false });

  moonCanvas.addEventListener('touchmove', (e) => {
    // While driving, demo/rover-look.js owns look-around via pointer events.
    // preventDefault here fires pointercancel and kills that drag, which is
    // why you could not look left and right from the rover.
    if (typeof roverPOVMode !== 'undefined' && roverPOVMode) return;
    if (e.touches.length === 1 && dragging) {
       e.preventDefault(); // Prevent scrolling while rotating moon
       const x = e.touches[0].clientX;
       const y = e.touches[0].clientY;
       const dx = x - prevX;
       const dy = y - prevY;

       // Use same rotation logic as desktop
       const rotSpeed = 0.005;
       const phi = dx * rotSpeed;
       const theta = dy * rotSpeed;
       
       const target = new THREE.Vector3(0, 0, 0);
       const offset = new THREE.Vector3().subVectors(moonCamera.position, target);
       const r = offset.length();
       
       let sphericalTheta = Math.acos(offset.y / r);
       let sphericalPhi = Math.atan2(offset.z, offset.x);
       
       sphericalPhi -= phi;
       sphericalTheta = Math.max(0.1, Math.min(Math.PI - 0.1, sphericalTheta - theta));
       
       moonCamera.position.x = target.x + r * Math.sin(sphericalTheta) * Math.cos(sphericalPhi);
       moonCamera.position.y = target.y + r * Math.cos(sphericalTheta);
       moonCamera.position.z = target.z + r * Math.sin(sphericalTheta) * Math.sin(sphericalPhi);
       moonCamera.lookAt(target);

       prevX = x;
       prevY = y;
    }
  }, { passive: false });

  moonCanvas.addEventListener('touchend', () => {
    dragging = false;
  });

  // Moon canvas click handler
  moonCanvas.addEventListener('click', e => {
    if (!moonSurfaceActive || isDragging) return;
    
    const rect = moonCanvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    
    raycaster.setFromCamera(mouse, moonCamera);
    const moonClickables = [moonStarship, moonViper, moonLRO, moonEarth].filter(obj => obj);
    const moonHits = raycaster.intersectObjects(moonClickables, true);
    
    if (moonHits.length > 0) {
      let objName = moonHits[0].object.userData.name;
      if (!objName && moonHits[0].object.parent) {
        objName = moonHits[0].object.parent.userData.name;
      }
      if (!objName && moonHits[0].object.parent && moonHits[0].object.parent.parent) {
        objName = moonHits[0].object.parent.parent.userData.name;
      }
      
      // VIPER click: enter drive mode (in drive mode, open its project)
      if (objName === 'VIPER') {
        if (!roverPOVMode) {
          enterRoverMode();
        } else {
          const vpub = PUBS.find(p => p.body === 'VIPER');
          if (vpub) {
            showDetail(vpub);
            highlightPublication('VIPER');
          }
        }
        return;
      }
      
      // Earth click: leave the Moon entirely, back to the solar system
      if (objName === 'Earth') {
        exitMoonMission();
        return;
      }
      
      // Starship / LRO: leave drive mode if active, stay on the Moon,
      // and open the associated project
      if (objName) {
        if (roverPOVMode) exitRoverToMoon();
        const pub = PUBS.find(p => p.body === objName);
        if (pub) {
          showDetail(pub);
          highlightPublication(objName);
        }
      }
    }
  });
  
  
  
  
  // Moon surface mouse controls
  moonCanvas.addEventListener('mousedown', e => {
    if (!moonSurfaceActive) return;
    isDragging = false;
    dragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
    if (!roverPOVMode) {
      moonCanvas.style.cursor = 'grabbing';
    }
  });
  
  moonCanvas.addEventListener('wheel', e => {
    if (!moonSurfaceActive) return;
    e.preventDefault();
    
    const delta = e.deltaY > 0 ? 0.85 : 1.15; 
    const direction = new THREE.Vector3();
    moonCamera.getWorldDirection(direction);
    
    moonCamera.position.add(direction.multiplyScalar((delta - 1) * 10));
    
    // Clamp camera distance
    const distance = moonCamera.position.length();
    if (distance < 3) {
      moonCamera.position.normalize().multiplyScalar(3);
    }
    if (distance > 150) {
      moonCamera.position.normalize().multiplyScalar(150);
    }
  }, { passive: false });
}  

function createCornerReticle(s) {
  const l = s * 0.3; // Length of the L-arms
  const g = new THREE.BufferGeometry();
  
  // Define 3 segments per corner: 
  // 1. Horizontal arm (l long)
  // 2. Vertical arm (l long)
  // 3. Diagonal link between tips (length of l)
  const v_new_shape = [
    // Top-Left Corner (x=-s, y=s)
    // 1. Horizontal arm (from -s to -s+l)
    -s, s, 0,        -s + l, s, 0,
    // 2. Vertical arm (from s to s-l)
    -s, s, 0,        -s, s - l, 0,
    // 3. Diagonal link (from (-s+l, s) to (-s, s-l))
    -s + l, s, 0,    -s, s - l, 0,
    
    // Top-Right Corner (x=s, y=s)
    // 1. Horizontal arm (from s to s-l)
    s, s, 0,         s - l, s, 0,
    // 2. Vertical arm (from s to s-l)
    s, s, 0,         s, s - l, 0,
    // 3. Diagonal link (from (s-l, s) to (s, s-l))
    s - l, s, 0,     s, s - l, 0,
    
    // Bottom-Left Corner (x=-s, y=-s)
    // 1. Horizontal arm (from -s to -s+l)
    -s, -s, 0,       -s + l, -s, 0,
    // 2. Vertical arm (from -s to -s+l)
    -s, -s, 0,       -s, -s + l, 0,
    // 3. Diagonal link (from (-s+l, -s) to (-s, -s+l))
    -s + l, -s, 0,   -s, -s + l, 0,
    
    // Bottom-Right Corner (x=s, y=-s)
    // 1. Horizontal arm (from s to s-l)
    s, -s, 0,        s - l, -s, 0,
    // 2. Vertical arm (from -s to -s+l)
    s, -s, 0,        s, -s + l, 0,
    // 3. Diagonal link (from (s-l, -s) to (s, -s+l))
    s - l, -s, 0,    s, -s + l, 0
  ];
  
  g.setAttribute('position', new THREE.Float32BufferAttribute(v_new_shape, 3));
  const mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffff00, transparent: true }));
  
  // No 45 degree rotation needed for this shape
  // mesh.rotation.z = Math.PI / 4; 
  
  return mesh;
}

const sunGeo = new THREE.SphereGeometry(18, 64, 64);
const sunMat = new THREE.MeshBasicMaterial({ 
  color: 0xfdb813,
  emissive: 0xfdb813,
  emissiveIntensity: 1
});
const sun = new THREE.Mesh(sunGeo, sunMat);
sun.userData = { name: 'Sun' };

const sunReticle = createCornerReticle(22);
sun.add(sunReticle);
sun.userData.reticle = sunReticle;


scene.add(sun);

// Living sun: churning photosphere, corona, prominences, flares (sun-activity.js)
SunActivity.init(sun);
sun.userData.spinSpeed = PlanetsReal.sunSpinSpeed();

// BODY DATA - CUSTOMIZE 3D OBJECTS HERE
const bodyData = [
  { name: 'Mercury', color: 0x8c7853, size: 3, orbit: 50, speed: 0.04, roughness: 0.9 },
  { name: 'Venus', color: 0xe8cda2, size: 4.5, orbit: 70, speed: 0.015, roughness: 0.6 },
  { name: 'Earth', color: 0x4a90e2, size: 7, orbit: 100, speed: 0.01, roughness: 0.7 },
  { name: 'Moon', color: 0xaaaaaa, size: 2.5, orbit: 100, speed: 0.01, isMoon: true, parent: 'Earth', moonDist: 15, roughness: 0.9, onSurface: false },
  { name: 'ISS', color: 0xcccccc, size: 4, orbit: 100, speed: 0.01, isMoon: true, parent: 'Earth', moonDist: 10, isStation: true, body: 'ISS' },
  { name: 'HWO', color: 0xffd700, size: 3, orbit: 100, speed: 0.000001, isMoon: true, parent: 'Earth', moonDist: -10, isLagrange: true, body: 'HWO' },
  { name: 'Starship', color: 0xeeeeee, size: 0.8, orbit: 100, speed: 0.01, isMoon: true, parent: 'Moon', moonDist: 0, isSpacecraft: true, onSurface: true, body: 'Starship' },
  { name: 'VIPER', color: 0x999999, size: 0.5, orbit: 100, speed: 0.01, isMoon: true, parent: 'Moon', moonDist: 0, isRover: true, onSurface: true, body: 'VIPER' },
  { name: 'LRO', color: 0xdddddd, size: 0.6, orbit: 100, speed: 0.01, isMoon: true, parent: 'Moon', moonDist: 5, isSatellite: true, body: 'LRO' },
  { name: 'Mars', color: 0xcd5c5c, size: 4, orbit: 135, speed: 0.008, roughness: 0.85 },
  { name: 'Jupiter', color: 0xc88b3a, size: 14, orbit: 210, speed: 0.002, roughness: 0.4 },
  { name: 'Io', color: 0xffd700, size: 1.2, orbit: 210, speed: 0.002, isMoon: true, parent: 'Jupiter', moonDist: 20, roughness: 0.8 },
  { name: 'Europa', color: 0xd4c4a0, size: 1.1, orbit: 210, speed: 0.002, isMoon: true, parent: 'Jupiter', moonDist: 24, roughness: 0.3 },
  { name: 'Ganymede', color: 0xa89988, size: 1.5, orbit: 210, speed: 0.002, isMoon: true, parent: 'Jupiter', moonDist: 28, roughness: 0.7 },
  { name: 'Callisto', color: 0x7a7265, size: 1.3, orbit: 210, speed: 0.002, isMoon: true, parent: 'Jupiter', moonDist: 32, roughness: 0.9 },
  { name: 'Saturn', color: 0xfad5a5, size: 12, orbit: 270, speed: 0.0009, hasRing: true, roughness: 0.5 },
  { name: 'Titan', color: 0xffa500, size: 1.4, orbit: 270, speed: 0.0009, isMoon: true, parent: 'Saturn', moonDist: 22, roughness: 0.4 },
  { name: 'Enceladus', color: 0xf0f8ff, size: 0.7, orbit: 270, speed: 0.0009, isMoon: true, parent: 'Saturn', moonDist: 18, roughness: 0.1 },
  { name: 'Rhea', color: 0xd3d3d3, size: 0.9, orbit: 270, speed: 0.0009, isMoon: true, parent: 'Saturn', moonDist: 20, roughness: 0.8 },
  { name: 'Uranus', color: 0x4fd0e7, size: 7, orbit: 330, speed: 0.0004, roughness: 0.3 },
  { name: 'Neptune', color: 0x4166f5, size: 6.8, orbit: 390, speed: 0.0001, roughness: 0.3 },
  { name: 'Ceres', color: 0x888888, size: 1.2, orbit: 165, speed: 0.005, roughness: 0.95 },
  { name: 'Vesta', color: 0xaa9988, size: 0.8, orbit: 170, speed: 0.0048, roughness: 0.9 },
  { name: 'Pallas', color: 0x9999aa, size: 0.7, orbit: 168, speed: 0.0049, roughness: 0.95 }
];

const bodies = {};
const orbits = [];
const moonOrbits = [];
const originalColors = new Map();

bodyData.forEach(d => {
  let mesh;
  
  if (d.isStation) {
    mesh = Spacecraft.buildISS();

  } else if (d.isLagrange) {
    // Habitable Worlds Observatory - telescope design
    const group = new THREE.Group();
    
    // Primary mirror (hexagonal segments style)
    const mirrorGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.15, 6);
    const mirrorMat = new THREE.MeshStandardMaterial({ 
      color: 0xffd700, 
      metalness: 0.95, 
      roughness: 0.05,
      emissive: 0x887700,
      emissiveIntensity: 0.2
    });
    const mirror = new THREE.Mesh(mirrorGeo, mirrorMat);
    mirror.rotation.x = Math.PI / 2;
    mirror.position.z = -0.5;
    group.add(mirror);
    
    // Secondary mirror
    const secMirrorGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.08, 6);
    const secMirror = new THREE.Mesh(secMirrorGeo, mirrorMat);
    secMirror.rotation.x = Math.PI / 2;
    secMirror.position.z = 1.5;
    group.add(secMirror);
    
    // Support struts
    const strutGeo = new THREE.CylinderGeometry(0.03, 0.03, 2, 8);
    const strutMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.3 });
    
    for (let i = 0; i < 4; i++) {
      const strut = new THREE.Mesh(strutGeo, strutMat);
      const angle = (i / 4) * Math.PI * 2;
      strut.position.x = Math.cos(angle) * 0.6;
      strut.position.y = Math.sin(angle) * 0.6;
      strut.position.z = 0.5;
      group.add(strut);
    }
    
    // Telescope body/bus
    const bodyGeo = new THREE.BoxGeometry(0.8, 0.8, 1.5);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.7, roughness: 0.4 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.z = -1.5;
    group.add(body);
    
    // Sun shield (multi-layer)
    const shieldGeo = new THREE.CylinderGeometry(1.5, 1.5, 0.05, 6);
    const shieldMat = new THREE.MeshStandardMaterial({ 
      color: 0x8888aa, 
      metalness: 0.6, 
      roughness: 0.3,
      transparent: true,
      opacity: 0.9
    });
    
    for (let i = 0; i < 3; i++) {
      const shield = new THREE.Mesh(shieldGeo, shieldMat);
      shield.rotation.x = Math.PI / 2;
      shield.position.z = -2.5 - i * 0.3;
      group.add(shield);
    }
    
    // Solar panels
    const panelGeo = new THREE.BoxGeometry(2, 0.03, 0.8);
    const panelMat = new THREE.MeshStandardMaterial({ 
      color: 0x1a3a5a, 
      metalness: 0.7, 
      roughness: 0.2,
      emissive: 0x0a1f3a,
      emissiveIntensity: 0.3
    });
    
    const panel1 = new THREE.Mesh(panelGeo, panelMat);
    panel1.position.set(-1.2, 0, -1.5);
    group.add(panel1);
    
    const panel2 = new THREE.Mesh(panelGeo, panelMat);
    panel2.position.set(1.2, 0, -1.5);
    group.add(panel2);
    
    // High-gain antenna
    const antennaGeo = new THREE.ConeGeometry(0.4, 0.3, 16);
    const antenna = new THREE.Mesh(antennaGeo, strutMat);
    antenna.position.set(0, 0, -3.5);
    antenna.rotation.x = Math.PI;
    group.add(antenna);
    
    group.userData = { name: d.name };
    mesh = group;
    
  } else if (d.isSpacecraft) {
    mesh = Spacecraft.buildStarshipHLS();
    mesh.scale.set(0.16, 0.16, 0.16);

  } else if (d.isRover) {
    mesh = Spacecraft.buildViper();

  } else if (d.isSatellite) {
    mesh = Spacecraft.buildLRO();

  } else {
    mesh = PlanetsReal.createPlanet(d);
  }
  
  mesh.userData.name = d.name;
  if (['Earth', 'Moon', 'Mars', 'HWO', 'VIPER'].includes(d.name)) {
    // VIPER's builder group is scaled 0.36, so compensate to get a small
    // world-size reticle that marks the rover as clickable on the Moon
    const rSz = d.name === 'HWO' ? 5 : d.name === 'VIPER' ? 3.2 : Math.max(d.size * 1.6, 3.5);
    const ret = createCornerReticle(rSz);
    mesh.add(ret);
    mesh.userData.reticle = ret;
  }
  scene.add(mesh);
  
  bodies[d.name] = { 
    mesh, 
    size: d.size,
    orbit: d.orbit, 
    speed: d.speed, 
    angle: Math.random() * Math.PI * 2, 
    isMoon: d.isMoon,
    parent: d.parent,
    moonDist: d.moonDist || 10,
    onSurface: d.onSurface || false,
    isSatellite: d.isSatellite || false,
    isLagrange: d.isLagrange || false
  };
  
  if (!d.isMoon) {
    const points = [];
    const segments = 256;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * d.orbit, 0, Math.sin(a) * d.orbit));
    }
    
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(points);
    const orbitMat = new THREE.LineDashedMaterial({ 
      color: 0xffffff, transparent: true, opacity: 0.35, dashSize: 3, gapSize: 2, linewidth: 1
    });
    const orbitLine = new THREE.Line(orbitGeo, orbitMat);
    orbitLine.computeLineDistances();
    orbitLine.renderOrder = 999;
    scene.add(orbitLine);
    orbits.push(orbitLine);
    
  } else if (d.parent && !d.onSurface && !d.isLagrange) {
    const points = [];
    const segments = 128;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * d.moonDist, 0, Math.sin(a) * d.moonDist));
    }
    
    const moonOrbitGeo = new THREE.BufferGeometry().setFromPoints(points);
    const moonOrbitMat = new THREE.LineDashedMaterial({ 
      color: 0x888888, transparent: true, opacity: 0.25, dashSize: 2, gapSize: 1.5
    });
    const moonOrbitLine = new THREE.Line(moonOrbitGeo, moonOrbitMat);
    moonOrbitLine.computeLineDistances();
    moonOrbitLine.renderOrder = 999;
    scene.add(moonOrbitLine);
    moonOrbits.push({line: moonOrbitLine, parent: d.parent});
  }
  
  if (d.hasRing) {
    PlanetsReal.addRing(mesh, d.size);
  }
});


let isAnimating = true;
let viperManualControl = false;
let roverPOVMode = false;
let roverCameraOffset = new THREE.Vector3(0, 2, 5);
let selectedBody = null;
let pausedPlanets = false;
let rotateMode = false;
let panMode = true;
let animationSpeed = 0.5;
let cameraFollowTarget = null;
let moonViperAngle = 0;
let moonLROAngle = 0;
let starshipVerticalPos = 0;
let starshipDirection = 1; // 1 for up, -1 for down

let lastFrameT = 0;
// Desktop hover only; a touch screen has no cursor to leave anything lit.
let refreshHover = () => {};

function animate() {
  requestAnimationFrame(animate);
  refreshHover();
  const tNow = performance.now() * 0.001;
  const rawDt = tNow - lastFrameT;
  const dtFrame = (lastFrameT && rawDt > 0.001) ? Math.min(0.05, rawDt) : 0.016;
  lastFrameT = tNow;
  PlanetsReal.update(tNow);
  const simPlaying = isAnimating && !pausedPlanets;
  // Motion follows the clock, not the frame count (a 120 Hz screen used to run
  // twice as fast). In 60ths of a second; space moves at an eighth of the old
  // pace, so 1x gives a year of about three minutes.
  const frames = dtFrame * 60;
  const step = animationSpeed * frames * 0.12;
  // Living sun: advance activity at the sim rate, and spin the sun at its
  // mapped real rotation rate so surface flares co-rotate.
  SunActivity.update(dtFrame * animationSpeed * 2.0, simPlaying);
  if (simPlaying) {
    sun.rotation.y += (sun.userData.spinSpeed || 0.0027) * step;
  }
  
  if (moonSurfaceActive) {
    const legendEl = document.getElementById('legendText');
    
    // --- START OF FIX ---
    if (isMobileDevice) {
        // MOBILE ONLY: Show the simple layout you liked before
        if (roverPOVMode) {
          legendEl.innerHTML = `<span class="legend-title">🎮 Rover Controls</span><strong>VIPER Rover POV</strong> · 🪨 Rocks Collected: ${window.rocksCollected || 0}/15 · Arrow Keys: ↑ Forward · ↓ Backward · ← Turn Left · → Turn Right · Spacebar: Speed Boost`;
        } else {
          legendEl.innerHTML = '<span class="legend-title">🌕 Moon Surface</span><strong>Click objects</strong> to view details · <strong>Click Earth</strong> to return · <strong>Drag</strong> to rotate · <strong>Pinch</strong> to zoom';
        }
    } else {
        // LAPTOP ONLY: the legend is closed once on entering rover mode
        // (enterRoverMode); the help button reopens it with driving
        // instructions, so never force it shut here.
        // If not in roverPOVMode, we do NOTHING here. 
        // This keeps your "How to Explore" HTML visible.
    }
    
    // Update rover POV camera if active
    if (roverPOVMode && moonViper) {
      const roverPos = moonViper.position.clone();
      const roverForward = new THREE.Vector3(0, 0, -1).applyQuaternion(moonViper.quaternion);
      const cameraPos = roverPos.clone().sub(roverForward.multiplyScalar(5)).add(new THREE.Vector3(0, 2, 0));
      moonCamera.position.copy(cameraPos);
      moonCamera.lookAt(roverPos.clone().add(roverForward.multiplyScalar(3)).add(new THREE.Vector3(0, 1, 0)));
    }
    
    // Animate Moon surface objects
    // Animate Moon surface objects
    if (isAnimating && !pausedPlanets) {

// Rover driving: velocity + inertia physics, terrain following, chassis
// tilt, wheel spin, dust and wheel tracks (moon-mission.js). Runs for both
// POV driving and arrow-key driving from the orbit view.
if ((roverPOVMode || viperManualControl) && moonViper) {
    const spd = MoonMission.stepRover(moonViper, roverState, roverBoost, animationSpeed, dtFrame);
    MoonMission.updateHUD(moonViper, spd, window.rocksCollected);
}

// VIPER rover - automatic control only if NOT in POV mode
if (!viperManualControl && !roverPOVMode) {
        moonViperAngle += 0.001 * animationSpeed * frames;
        const roverRadius = 12;
        moonViper.position.x = Math.cos(moonViperAngle) * roverRadius;
        moonViper.position.z = Math.sin(moonViperAngle) * roverRadius;
        moonViper.position.y = MoonMission.heightAt(moonViper.position.x, moonViper.position.z);
        moonViper.rotation.y = moonViperAngle + Math.PI / 2;
      }
      MoonMission.updateDust(dtFrame);
      // Check for rock collection (only while driving: rocks are hidden and
      // irrelevant in the overview, and the auto-circling rover must not
      // trigger the green pickup flash there)
      if (roverPOVMode && window.moonRocks) {
        window.moonRocks.forEach(rock => {
          if (!rock.userData.collected) {
            const distance = moonViper.position.distanceTo(rock.position);
            if (distance < 2) {
              rock.userData.collected = true;
              window.rocksCollected++;
              
              // Collection animation - make rover flash green
              window.viperIsGlowing = true; // <--- ADD THIS FLAG
              
              const flashMats = new Set();
              moonViper.traverse(child => { if (child.material) flashMats.add(child.material); });
              flashMats.forEach(m => {
                if (!m.userData._origFlash) {
                  m.userData._origFlash = {
                    color: m.color ? m.color.getHex() : null,
                    emissive: m.emissive ? m.emissive.getHex() : null,
                    intensity: m.emissiveIntensity
                  };
                }
                if (m.emissive) {
                  m.emissive.setHex(0x00ff00);
                  m.emissiveIntensity = 2.0;
                }
                if (m.color) m.color.setHex(0x00ff00);
              });

              setTimeout(() => {
                window.viperIsGlowing = false;
                flashMats.forEach(m => {
                  const o = m.userData._origFlash;
                  if (!o) return;
                  if (m.emissive && o.emissive !== null) {
                    m.emissive.setHex(o.emissive);
                    m.emissiveIntensity = o.intensity;
                  }
                  if (m.color && o.color !== null) m.color.setHex(o.color);
                });
              }, 500);
              
              const startScale = rock.scale.clone();
              const startY = rock.position.y;
              let animProgress = 0;
              
              function animateCollection() {
                animProgress += 0.04;
                if (animProgress < 1) {
                  // Float up and spin
                  rock.position.y = startY + Math.sin(animProgress * Math.PI) * 3;
                  const scale = 1.2 - animProgress * 1.2;
                  rock.scale.set(
                    startScale.x * scale,
                    startScale.y * scale,
                    startScale.z * scale
                  );
                  rock.rotation.y += 0.3;
                  rock.rotation.x += 0.2;
                  
                  // Glow effect
                  if (rock.material.emissive) {
                    rock.material.emissive.setHex(0xffaa00);
                    rock.material.emissiveIntensity = 0.5 * (1 - animProgress);
                  }
                  
                  requestAnimationFrame(animateCollection);
                } else {
                  moonScene.remove(rock);
                }
              }
              animateCollection();
              
              
              // Update legend with collection count
              const legendEl = document.getElementById('legendText');
              if (roverPOVMode) {
                legendEl.innerHTML = `<span class="legend-title">🎮 Rover Controls</span><strong>VIPER Rover POV</strong> · 🪨 Rocks Collected: ${window.rocksCollected}/15 · Arrow Keys: ↑ Forward · ↓ Backward · ← Turn Left · → Turn Right · Spacebar: Speed Boost`;
              }
            }
          }
        });
      }
      
      // Starship slow takeoff and landing
      starshipVerticalPos += 0.015 * animationSpeed * frames * starshipDirection;
      if (starshipVerticalPos > 15) {
        starshipDirection = -1;
      } else if (starshipVerticalPos < 0) {
        starshipDirection = 1;
        starshipVerticalPos = 0;
      }
      moonStarship.position.y = (moonStarship.userData.baseY || 0) + starshipVerticalPos;

      // LRO flying overhead in circular orbit
      moonLROAngle += 0.008 * animationSpeed * frames;
      const lroRadius = 35;
      const lroHeight = 20;
      moonLRO.position.x = Math.cos(moonLROAngle) * lroRadius;
      moonLRO.position.y = lroHeight;
      moonLRO.position.z = Math.sin(moonLROAngle) * lroRadius;
      
      const lookAhead = new THREE.Vector3(
        Math.cos(moonLROAngle + 0.1) * lroRadius,
        lroHeight,
        Math.sin(moonLROAngle + 0.1) * lroRadius
      );
      moonLRO.lookAt(lookAhead);
      
      moonEarth.rotation.y += 0.001 * frames;
    }
    moonRenderer.render(moonScene, moonCamera);
    return;
  } else {
    // --- ONLY OVERWRITE ON MOBILE ---
    if (isMobileDevice) {
        const legendEl = document.getElementById('legendText');
        legendEl.innerHTML = `
    <div style="margin-bottom:1px;">• Objects with yellow reticles are linked to projects. Click them to view details.</div>
    <div style="margin-bottom:1px;">• Use the bottom bar to pause, play, change speed or reset the animation.</div>
    <div style="margin-bottom:7px;">• When driving the lunar rover, click on play and use arrows of the bottom bar.</div>
`;
    }
    // Laptop (else) does nothing here, allowing your manual HTML to stay as it is.
  }
  
  // Original solar system animation
  if (isAnimating && !pausedPlanets) {

    // Animate Sun Reticle
    if (sun.userData.reticle) {
      sun.userData.reticle.lookAt(camera.position);
      sun.userData.reticle.material.opacity = 0.7 + Math.sin(Date.now() * 0.0015) * 0.3;
    }

    Object.entries(bodies).forEach(([name, b]) => {
      if (b.orbit > 0) {
        b.angle += b.speed * step;
        
        if (b.isMoon && b.parent) {
          const parentBody = bodies[b.parent];
          if (parentBody) {
            if (b.isLagrange) {
              const earthAngle = parentBody.angle;
              const l2Distance = 50;
              
              b.mesh.position.x = parentBody.mesh.position.x + Math.cos(earthAngle) * l2Distance;
              b.mesh.position.z = parentBody.mesh.position.z + Math.sin(earthAngle) * l2Distance;
              b.mesh.position.y = 0;
              
              const orbitRadius = 5;
              const orbitSpeed = b.angle * 0.5;
              b.mesh.position.x += Math.cos(orbitSpeed) * orbitRadius;
              b.mesh.position.z += Math.sin(orbitSpeed) * orbitRadius;
              
              b.mesh.rotation.y += 0.001 * frames;
              
            } else if (b.onSurface) {
              const parentRadius = parentBody.mesh.geometry && parentBody.mesh.geometry.parameters 
                ? parentBody.mesh.geometry.parameters.radius 
                : 2.5;
              
              // fixed 2.2-radian offset keeps Starship well clear of
              // VIPER on the surface circle so the two never overlap
              const surfaceAngle = name === 'VIPER' ? b.angle * 0.15 : b.angle * 0.2 + 2.2;
              const heightOffset = name === 'VIPER' ? 0.13 : 0.05;
              
              const orbitPhase = parentBody.angle || 0;
              const localAngle = surfaceAngle + orbitPhase;
              
              const x = Math.cos(localAngle) * Math.sin(Math.PI / 4);
              const y = Math.sin(Math.PI / 4);
              const z = Math.sin(localAngle) * Math.sin(Math.PI / 4);
              
              const surfacePoint = new THREE.Vector3(x, y, z).normalize().multiplyScalar(parentRadius);
              
              b.mesh.position.copy(parentBody.mesh.position).add(surfacePoint);
              b.mesh.position.y += heightOffset;
              
              const normal = surfacePoint.clone().normalize();
              b.mesh.up.copy(normal);
              
              const forward = new THREE.Vector3(-Math.sin(localAngle), 0, Math.cos(localAngle));
              const target = b.mesh.position.clone().add(forward);
              b.mesh.lookAt(target);
              
            } else if (b.isSatellite) {
              const orbitSpeed = 4;
              b.mesh.position.x = parentBody.mesh.position.x + Math.cos(b.angle * orbitSpeed) * b.moonDist;
              b.mesh.position.y = parentBody.mesh.position.y + Math.sin(b.angle * orbitSpeed * 0.5) * (b.moonDist * 0.3);
              b.mesh.position.z = parentBody.mesh.position.z + Math.sin(b.angle * orbitSpeed) * b.moonDist;
            } else {
              const moonSpeed = 3;   // framing.js divides by it
              b.mesh.position.x = parentBody.mesh.position.x + Math.cos(b.angle * moonSpeed) * b.moonDist;
              b.mesh.position.y = parentBody.mesh.position.y;
              b.mesh.position.z = parentBody.mesh.position.z + Math.sin(b.angle * moonSpeed) * b.moonDist;
            }
          }
        } else if (!b.isMoon) {
          b.mesh.position.x = Math.cos(b.angle) * b.orbit;
          b.mesh.position.z = Math.sin(b.angle) * b.orbit;
        }
      }
      
      // Animate Planet Reticles
      if (b.mesh.userData.reticle) {
        b.mesh.userData.reticle.lookAt(camera.position);
        b.mesh.userData.reticle.material.opacity = 0.7 + Math.sin(Date.now() * 0.0015) * 0.3;
      }

      if (!b.onSurface && !b.isLagrange) {
        const spinNode = b.mesh.userData.spinTarget || b.mesh;
        if (b.mesh.userData.tidalLock && b.isMoon && b.parent && bodies[b.parent]) {
          // tidally locked: keep the same face toward the parent by pointing
          // the spin node's rotation at the parent every frame (like our Moon)
          const parentPos = bodies[b.parent].mesh.position;
          const dx = parentPos.x - b.mesh.position.x;
          const dz = parentPos.z - b.mesh.position.z;
          spinNode.rotation.y = Math.atan2(dx, dz);
        } else {
          // real, perceptually-mapped rotation rate (signed for retrograde)
          spinNode.rotation.y += (b.mesh.userData.spinSpeed || 0.01) * step;
        }
      }
    });
    
    moonOrbits.forEach(mo => {
      const parent = bodies[mo.parent];
      if (parent) {
        mo.line.position.copy(parent.mesh.position);
      }
    });
  }
  
  if (cameraFollowTarget && bodies[cameraFollowTarget]) {
    const target = bodies[cameraFollowTarget].mesh.position;
    const offset = new THREE.Vector3().subVectors(camera.position, target);
    const distance = offset.length();
    offset.normalize().multiplyScalar(distance);
    camera.position.copy(target).add(offset);
    camera.lookAt(target);
  }
  
  renderer.render(scene, camera);
}

// First frame only once every script has run: cinematic.js (bloom, tone
// mapping, the Sun's dimming) loads after this file, and frames drawn before
// it showed the scene, the Sun above all, changing look in steps.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', animate, { once: true });
else animate();

// Initialize raycaster and mouse BEFORE event listeners
let dragging = false, prevX = 0, prevY = 0;
let isDragging = false;

// Reset dragging state when mouse leaves canvas
canvas.addEventListener('mouseleave', () => {
  dragging = false;
  isDragging = false;
});

// Get moonCanvas reference early
const moonCanvas = document.getElementById('moonSurface');

moonCanvas.addEventListener('mouseleave', () => {
  dragging = false;
  isDragging = false;
  const hoverHint = document.getElementById('hoverHint');
  if (hoverHint) hoverHint.classList.remove('active');
});


canvas.addEventListener('mousedown', e => {
  isDragging = false;
  dragging = true;
  prevX = e.clientX;
  prevY = e.clientY;
  canvas.style.cursor = 'grabbing';
});

// Moon surface hover detection - GLOBAL
// Store original colors for Moon objects
const moonObjectColors = {
  'Starship': 0xf0f0f0,
  'VIPER': 0x999999,
  'LRO': 0xdddddd,
  'Earth': 0x4a90e2
};

// Moon surface hover detection
moonCanvas.addEventListener('mousemove', e => {
  if (!moonSurfaceActive) return;
  // Touch devices fire a single synthetic mousemove on tap with no follow-up
  // to clear it, which left the tapped object (e.g. VIPER) stuck bright white
  // while driving. Hover highlighting is a desktop-only affordance.
  if (isMobileDevice) return;

  if (isDragging) return;  // Use isDragging instead of dragging
  
  const rect = moonCanvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  
  raycaster.setFromCamera(mouse, moonCamera);
  const moonHoverables = [moonStarship, moonViper, moonLRO, moonEarth].filter(obj => obj);
  const moonHits = raycaster.intersectObjects(moonHoverables, true);
  
  const hoverHint = document.getElementById('hoverHint');
  
  // Always reset ALL objects first
  [moonStarship, moonViper, moonLRO].forEach(obj => {
    if (obj) {
      // If this is the VIPER and it is currently doing the green flash, skip resetting it
      if (obj === moonViper && window.viperIsGlowing) return;

      eachEmissiveMaterial(obj, restoreEmissive);
    }
  });
  
  if (moonEarth) PlanetsReal.setHighlight(moonEarth, false);
  
  // Clear publication highlights
  document.querySelectorAll('.pub-card').forEach(card => {
    card.classList.remove('highlighted');
  });
  
  // Now highlight hovered object - NO dragging check here!
  if (moonHits.length > 0) {
    let objName = moonHits[0].object.userData.name;
    if (!objName && moonHits[0].object.parent) {
      objName = moonHits[0].object.parent.userData.name;
    }
    if (!objName && moonHits[0].object.parent && moonHits[0].object.parent.parent) {
      objName = moonHits[0].object.parent.parent.userData.name;
    }
    
    if (objName) {
      // Find the group object
      let targetGroup = null;
      if (objName === 'Starship') targetGroup = moonStarship;
      else if (objName === 'VIPER') targetGroup = moonViper;
      else if (objName === 'LRO') targetGroup = moonLRO;
      else if (objName === 'Earth') targetGroup = moonEarth;
      
      // Highlight with bright white glow
      if (targetGroup && targetGroup !== moonEarth) {
        eachEmissiveMaterial(targetGroup, m => {
          rememberEmissive(m);
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 1.5;
        });
      } else if (targetGroup === moonEarth) {
        PlanetsReal.setHighlight(moonEarth, true);
      }
      
      moonCanvas.style.cursor = 'pointer';
      highlightPublication(objName);
      
      // Show hints
      if (hoverHint) {
        let hintText = '';
        if (objName === 'Starship') hintText = ' Click to view Starship publication';
        else if (objName === 'VIPER') hintText = roverPOVMode ? ' Click to view VIPER publication' : ' Click to enter rover driving mode';
        else if (objName === 'LRO') hintText = ' Click to view LRO publication';
        else if (objName === 'Earth') hintText = ' Click to return to Earth view';
        
        if (hintText) {
          hoverHint.textContent = hintText;
          hoverHint.style.left = e.clientX + 15 + 'px';
          hoverHint.style.top = e.clientY + 15 + 'px';
          hoverHint.classList.add('active');
        }
      }
    }
  } else {
    moonCanvas.style.cursor = 'default';
    if (hoverHint) hoverHint.classList.remove('active');
  }
});
 

moonCanvas.addEventListener('mousedown', e => {
  if (!moonSurfaceActive) return;
  isDragging = false;
  dragging = true;
  prevX = e.clientX;
  prevY = e.clientY;
  moonCanvas.style.cursor = 'grabbing';
});

moonCanvas.addEventListener('wheel', e => {
  if (!moonSurfaceActive) return;
  e.preventDefault();
  
  const delta = e.deltaY > 0 ? 0.85 : 1.15;
  const direction = new THREE.Vector3();
  moonCamera.getWorldDirection(direction);
  
  moonCamera.position.add(direction.multiplyScalar((delta - 1) * 10));
  
  // Clamp camera distance
  const distance = moonCamera.position.length();
  if (distance < 3) {
    moonCamera.position.normalize().multiplyScalar(3);
  }
  if (distance > 150) {
    moonCamera.position.normalize().multiplyScalar(150);
  }
}, { passive: false });

document.addEventListener('mousemove', e => {
  if (!dragging) return;
  
  const dx = e.clientX - prevX;
  const dy = e.clientY - prevY;
  
  if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
    isDragging = true;
  }
  
  // Moon surface camera controls
  if (moonSurfaceActive) {
    const rotSpeed = 0.005;
    
    if (panMode || e.shiftKey) {
      const panSpeed = 0.3;
      const right = new THREE.Vector3();
      const up = new THREE.Vector3();
      
      moonCamera.getWorldDirection(right);
      right.cross(moonCamera.up).normalize();
      up.copy(moonCamera.up).normalize();
      
      right.multiplyScalar(-dx * panSpeed);
      up.multiplyScalar(dy * panSpeed);
      
      moonCamera.position.add(right);
      moonCamera.position.add(up);
    } else {
      const phi = dx * rotSpeed;
      const theta = dy * rotSpeed;
      
      const target = new THREE.Vector3(0, 0, 0);
      const offset = new THREE.Vector3().subVectors(moonCamera.position, target);
      const r = offset.length();
      
      let sphericalTheta = Math.acos(offset.y / r);
      let sphericalPhi = Math.atan2(offset.z, offset.x);
      
      sphericalPhi -= phi;
      sphericalTheta = Math.max(0.1, Math.min(Math.PI - 0.1, sphericalTheta - theta));
      
      moonCamera.position.x = target.x + r * Math.sin(sphericalTheta) * Math.cos(sphericalPhi);
      moonCamera.position.y = target.y + r * Math.cos(sphericalTheta);
      moonCamera.position.z = target.z + r * Math.sin(sphericalTheta) * Math.sin(sphericalPhi);
      moonCamera.lookAt(target);
    }
    
    prevX = e.clientX;
    prevY = e.clientY;
    return;
  }
  
  // Original solar system controls
  if (panMode || e.shiftKey) {
    const panSpeed = 0.5;
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    
    camera.getWorldDirection(right);
    right.cross(camera.up).normalize();
    up.copy(camera.up).normalize();
    
    right.multiplyScalar(-dx * panSpeed);
    up.multiplyScalar(dy * panSpeed);
    
    camera.position.add(right);
    camera.position.add(up);
    
    cameraFollowTarget = null;
    
  } else {
    const rotSpeed = 0.005;
    const phi = dx * rotSpeed;
    const theta = dy * rotSpeed;
    
    const target = cameraFollowTarget && bodies[cameraFollowTarget] 
      ? bodies[cameraFollowTarget].mesh.position 
      : getCurrentViewTarget(); 
    
    const offset = new THREE.Vector3().subVectors(camera.position, target);
    const r = offset.length();
    
    let sphericalTheta = Math.acos(offset.y / r);
    let sphericalPhi = Math.atan2(offset.z, offset.x);
    
    sphericalPhi -= phi;
    sphericalTheta = Math.max(0.1, Math.min(Math.PI - 0.1, sphericalTheta - theta));
    
    camera.position.x = target.x + r * Math.sin(sphericalTheta) * Math.cos(sphericalPhi);
    camera.position.y = target.y + r * Math.cos(sphericalTheta);
    camera.position.z = target.z + r * Math.sin(sphericalTheta) * Math.sin(sphericalPhi);
    camera.lookAt(target);
  }
  
  prevX = e.clientX;
  prevY = e.clientY;
});

document.addEventListener('mouseup', () => {
  dragging = false;
  canvas.style.cursor = 'default';
  moonCanvas.style.cursor = 'default';
  setTimeout(() => { isDragging = false; }, 50);
});

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  
  const delta = e.deltaY > 0 ? 1.35 : 0.75;
  const zoomMultiplier = Math.abs(e.deltaY) > 100 ? 1.5 : 1.0;  // Faster for larger movements
  const finalDelta = (e.deltaY > 0 ? 1.35 : 0.75) * zoomMultiplier;
  // const delta = e.deltaY > 0 ? 1.15 : 0.85; 
//const delta = e.deltaY > 0 ? 1.08 : 0.92;
  
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);
  const distance = camera.position.length();
  const currentTarget = camera.position.clone().add(direction.multiplyScalar(distance * 0.3));
  
  const offset = new THREE.Vector3().subVectors(camera.position, currentTarget);
  offset.multiplyScalar(finalDelta);
  
  const len = offset.length();
  if (len < 10) offset.normalize().multiplyScalar(10);
  if (len > 1200) offset.normalize().multiplyScalar(1200);
  
  camera.position.copy(currentTarget).add(offset);
  camera.lookAt(currentTarget);
  
}, { passive: false });

const raycaster = new THREE.Raycaster();
raycaster.params.Points.threshold = 0.5;
const mouse = new THREE.Vector2();

canvas.addEventListener('click', e => {
  // Mobile: Don't trigger click if we were rotating/panning
  if (isMobileDevice && isTouchInteracting) {
    isTouchInteracting = false;
    return;
  }
  if (isDragging) return;
  
  const rect = canvas.getBoundingClientRect();
  // Support both mouse and touch events
  const clientX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
  const clientY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
  mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  
  // Handle Moon surface clicks
  if (moonSurfaceActive) {
    raycaster.setFromCamera(mouse, moonCamera);
    const moonClickables = [moonStarship, moonViper, moonLRO, moonEarth].filter(obj => obj);
    const moonHits = raycaster.intersectObjects(moonClickables, true);
    
    if (moonHits.length > 0) {
      let objName = moonHits[0].object.userData.name;
      if (!objName && moonHits[0].object.parent) {
        objName = moonHits[0].object.parent.userData.name;
      }
      if (!objName && moonHits[0].object.parent && moonHits[0].object.parent.parent) {
        objName = moonHits[0].object.parent.parent.userData.name;
      }
      
      // Check if Earth was clicked - exit Moon view
      if (moonEarth && (moonHits[0].object === moonEarth || moonHits[0].object.parent === moonEarth)) {
        moonSurfaceActive = false;
        restoreSimState();
        document.getElementById('moonSurface').classList.remove('active');
        MoonMission.hideMission();
        
        const earthPub = PUBS.find(p => p.body === 'Earth');
        if (earthPub) {
          showDetail(earthPub);
          highlightPublication('Earth');
          setTimeout(() => zoomToBody('Earth'), 100);
        }
        return;
      }
      
      if (objName) {
        const pub = PUBS.find(p => p.body === objName);
        if (pub) {
          showDetail(pub);
          highlightPublication(objName);
          // Stay in Moon view for Starship, VIPER, LRO
        }
      }
    }
    return;
  }
  
  // Original solar system click handling continues...
  
  // Original solar system click handling
  raycaster.setFromCamera(mouse, camera);
  const clickables = Object.values(bodies).map(b => b.mesh).concat([sun]);
  const hits = raycaster.intersectObjects(clickables, true);
  
  if (hits.length > 0) {
    const resolveName = h => {
      let o = h.object;
      while (o && !(o.userData && o.userData.name)) o = o.parent;
      return o ? o.userData.name : null;
    };
    let bodyName = resolveName(hits[0]);
    // VIPER stands beside Starship on the Moon and is the smallest target;
    // when it is among the front hits, let it win the tie so a click on the
    // rover reliably starts the drive mode
    for (const h of hits) {
      if (h.distance > hits[0].distance + 3) break;
      if (resolveName(h) === 'VIPER') { bodyName = 'VIPER'; break; }
    }
    
    if (bodyName) {
      selectedBody = bodyName;
      
      const bodyInfo = bodyData.find(b => b.name === bodyName);
      const targetBody = bodyInfo && bodyInfo.body ? bodyInfo.body : bodyName;
      
      zoomToBody(bodyName);
      
      const pub = PUBS.find(p => p.body === targetBody);
      if (pub) {
        setTimeout(() => showDetail(pub), 300);
        highlightPublication(targetBody);
      }
      // No publication on this body - Jupiter, Venus, Neptune, a moon - so
      // just fly there and leave the right-hand panel exactly as it was.
      //
      // This used to call hideDetail(), which did two unwanted things. It
      // closed whatever you were reading, and worse, camera.js watches
      // #detailView for exactly that class change and treats it as "the
      // visitor left the object": it clears the follow lock, cancels the
      // in-flight animation and calls framing.place(). The flight to Jupiter
      // had already started one line above, so the camera was yanked back to
      // the opening pose a frame later and the click looked like it did
      // nothing at all.
    }
  }
});

// Disable hover detection on mobile (too thin for touch)
if (!isMobileDevice) {
  // Hovering was only ever re-evaluated on mousemove, which left objects lit
  // in two situations the visitor hits constantly:
  //
  //   1. The cursor leaves the canvas. mouseleave below only reset dragging,
  //      so nothing was ever unlit - and moving off the map to read the text
  //      on the right is exactly what you do once a publication is open.
  //   2. The scene moves under a still cursor: the flight that opening a
  //      publication starts, or simply planets travelling along their orbits.
  //      No mousemove fires, so whatever was under the pointer stays lit even
  //      though the pointer is no longer on it.
  //
  // The same evaluation is now replayed whenever the camera has moved, and
  // leaving the canvas clears everything.
  let lastHoverEvent = null;

  function clearHover() {
    Object.keys(bodies).forEach(name => unhighlightBody(name));
    unhighlightBody('Sun');
    canvas.style.cursor = 'default';
    const hh = document.getElementById('hoverHint');
    if (hh) hh.classList.remove('active');
    document.querySelectorAll('.pub-card').forEach(c => c.classList.remove('highlighted'));
  }

  function updateHover(e) {
    if (dragging) return;
    if (moonSurfaceActive) return; 
    // The opening sunrise plays behind a pointer nobody is aiming with: it
    // still rests where the welcome card's button was.
    if (document.documentElement.classList.contains('sunrise')) {
      lastHoverEvent = null;
      clearHover();
      return;
    }
    
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    
    raycaster.setFromCamera(mouse, camera);
    const clickables = Object.values(bodies).map(b => b.mesh).concat([sun]);
    const hits = raycaster.intersectObjects(clickables, true);
    
    Object.keys(bodies).forEach(name => unhighlightBody(name));
    unhighlightBody('Sun');
    
    const hoverHint = document.getElementById('hoverHint');
    
    if (hits.length > 0) {
      let bodyName = hits[0].object.userData.name;
      if (!bodyName && hits[0].object.parent && hits[0].object.parent.userData) {
        bodyName = hits[0].object.parent.userData.name;
      }
      if (!bodyName && hits[0].object.parent && hits[0].object.parent.parent && hits[0].object.parent.parent.userData) {
        bodyName = hits[0].object.parent.parent.userData.name;
      }
      
      if (bodyName) {
        highlightBody(bodyName);
        
        const bodyInfo = bodyData.find(b => b.name === bodyName);
        const targetBody = bodyInfo && bodyInfo.body ? bodyInfo.body : bodyName;
        
        highlightPublication(targetBody);
        canvas.style.cursor = 'pointer';
        
        // Show hints for the Moon and the VIPER rover on its surface
        if (bodyName === 'Moon') {
          hoverHint.textContent = 'Click to explore Moon surface view';
          hoverHint.style.left = e.clientX + 15 + 'px';
          hoverHint.style.top = e.clientY + 15 + 'px';
          hoverHint.classList.add('active');
        } else if (bodyName === 'VIPER') {
          hoverHint.textContent = 'Click to drive the VIPER rover';
          hoverHint.style.left = e.clientX + 15 + 'px';
          hoverHint.style.top = e.clientY + 15 + 'px';
          hoverHint.classList.add('active');
        } else {
          hoverHint.classList.remove('active');
        }
      }
    } else {
      canvas.style.cursor = 'default';
      hoverHint.classList.remove('active');
      document.querySelectorAll('.pub-card').forEach(card => {
        card.classList.remove('highlighted');
      });
    }
  }

  canvas.addEventListener('mousemove', e => { lastHoverEvent = e; updateHover(e); });
  canvas.addEventListener('mouseleave', () => { lastHoverEvent = null; clearHover(); });

  // Replayed from the render loop, but only when the camera has actually
  // moved, and at most ~16 times a second: the raycast walks the real GLB
  // models, so it is not something to run every frame for nothing.
  const _hoverCam = new THREE.Vector3(1e9, 1e9, 1e9);
  let _hoverAt = 0;
  refreshHover = function () {
    if (!lastHoverEvent || dragging || moonSurfaceActive) return;
    if (camera.position.distanceToSquared(_hoverCam) < 1e-6) return;
    const now = performance.now();
    if (now - _hoverAt < 60) return;
    _hoverAt = now;
    _hoverCam.copy(camera.position);
    updateHover(lastHoverEvent);
  };
}


function zoomToBody(name) {
  // Check if clicking Moon - activate surface view
  if (name === 'VIPER') {
    enterRoverMode();
    return;
  }

  if (name === 'Moon' ) {
     // every Moon click plays the scene and re-centers on Starship,
     // even if the surface view is already active
     saveSimStateOnce();
     forcePlayFast();
     if (moonScene) frameMoonOverview();
     if (!moonSurfaceActive) {
      moonSurfaceActive = true;
      
      // Reset all highlights in main solar system
      Object.keys(bodies).forEach(name => unhighlightBody(name));
      unhighlightBody('Sun');
      document.querySelectorAll('.pub-card').forEach(card => {
        card.classList.remove('highlighted');
      });
 
      // Hide any active hints
      const hoverHint = document.getElementById('hoverHint');
      if (hoverHint) hoverHint.classList.remove('active');

      
      document.getElementById('moonSurface').classList.add('active');
      if (!moonScene) initMoonSurface();
      frameMoonOverview();
    }
    return;
  }
  
  const body = bodies[name] || (name === 'Sun' ? { mesh: sun } : null);
  if (!body) return;
  
  const targetPos = body.mesh.position.clone();
  
  let bodySize = 6;
  if (name === 'Sun') bodySize = 18;
  else if (name === 'Jupiter') bodySize = 14;
  else if (name === 'Saturn') bodySize = 12;
  else if (name === 'ISS') bodySize = 4;
  else if (name === 'HWO') bodySize = 3;
  else if (name === 'Earth') bodySize = 7;
  else if (name === 'Starship') bodySize = 1.5;
  else if (name === 'VIPER') bodySize = 1;
  else if (name === 'LRO') bodySize = 1.2;
  
  let distance = Math.max(30, bodySize * 6);
  if (name === 'ISS' || name === 'HWO' || name === 'Starship' || name === 'VIPER' || name === 'LRO') {
    distance = bodySize * 8;
  }
  
  const direction = new THREE.Vector3().subVectors(camera.position, targetPos).normalize();
  const newCamPos = targetPos.clone().add(direction.multiplyScalar(distance));
  
  const startPos = camera.position.clone();
  let progress = 0;
  
  cameraFollowTarget = name;
  
  function animateCamera() {
    progress += 0.03;
    if (progress <= 1) {
      camera.position.lerpVectors(startPos, newCamPos, progress);
      camera.lookAt(targetPos);
      requestAnimationFrame(animateCamera);
    }
  }
  animateCamera();
}

document.getElementById('btnReset').addEventListener('click', () => {
  if (moonSurfaceActive) {
    moonSurfaceActive = false;
        restoreSimState();
    roverPOVMode = false;
    viperManualControl = false;

    // RESET ROCK VISIBILITY
    if (window.moonRocks) {
      window.moonRocks.forEach(rock => {
        rock.visible = false;
      });
    }
    document.getElementById('moonSurface').classList.remove('active');
        MoonMission.hideMission();
    
    // Ensure we switch back to standard controls
    toggleRoverControls(false);

    // Reset rocks
    if (window.moonRocks) {
      window.moonRocks.forEach(rock => {
        if (rock.userData.collected) {
          rock.userData.collected = false;
          rock.scale.set(1, 1, 1);
          if (!moonScene.children.includes(rock)) {
            moonScene.add(rock);
          }
        }
      });
      window.rocksCollected = 0;
    }
  }
  
  camera.position.set(250, 200, 250);
  camera.lookAt(0, 0, 0);
  selectedBody = null;
  pausedPlanets = false;
  cameraFollowTarget = null;
  hideDetail();
  
  document.querySelectorAll('.pub-card').forEach(card => {
    card.classList.remove('highlighted');
  });
  
  document.getElementById('btnPause').className = 'is-pause';
});

document.getElementById('btnPause').addEventListener('click', e => {
  pausedPlanets = !pausedPlanets;
  e.target.className = pausedPlanets ? 'is-play' : 'is-pause';
});

const speedBtn = document.getElementById('btnSpeed');
const speedDropdown = document.getElementById('speedDropdown');

// Single, touch-and-mouse implementation. Visibility is driven purely by the
// .active class, which BOTH the desktop and mobile stylesheets key off. The
// old code toggled inline style.display in one handler and .active in a
// duplicate handler; on mobile they cancelled out so speed taps never
// registered.
function setSpeedOpen(open) {
  // On mobile the controls bar and the .left panel both clip overflow, so an
  // absolutely-positioned dropdown gets cut off and its options aren't
  // tappable. Position it fixed (relative to the viewport) above the speed
  // button when opening, which escapes every ancestor's clipping.
  speedDropdown.classList.toggle('active', open);
  if (open && isMobileDevice) {
    const r = speedBtn.getBoundingClientRect();
    speedDropdown.style.position = 'fixed';
    speedDropdown.style.transform = 'none';
    speedDropdown.style.right = 'auto';
    speedDropdown.style.bottom = 'auto';
    // measure the now-visible dropdown, then place it and clamp fully inside
    // the viewport so it is never clipped or off-screen in any orientation
    const dw = speedDropdown.offsetWidth, dh = speedDropdown.offsetHeight;
    let left = r.left + r.width / 2 - dw / 2;
    let top = (window.innerHeight - r.bottom > dh + 16) ? (r.bottom + 8) : (r.top - dh - 8);
    left = Math.max(6, Math.min(left, window.innerWidth - dw - 6));
    top = Math.max(6, Math.min(top, window.innerHeight - dh - 6));
    speedDropdown.style.left = left + 'px';
    speedDropdown.style.top = top + 'px';
  }
}
function isSpeedOpen() { return speedDropdown.classList.contains('active'); }

function chooseSpeed(el) {
  const speed = parseFloat(el.dataset.speed);
  if (isNaN(speed)) return;
  animationSpeed = speed * 0.5; // scale relative to base
  speedBtn.textContent = speed + 'x';
  setSpeedOpen(false);
}

// Fire a handler on tap for both touch and mouse, without the mobile ghost
// click double-firing it: touchend handles the tap and suppresses the
// synthetic click that follows.
function onTap(el, handler) {
  let touchedAt = 0;
  el.addEventListener('touchend', (e) => {
    touchedAt = Date.now();
    e.preventDefault();
    e.stopPropagation();
    handler();
  }, { passive: false });
  el.addEventListener('click', (e) => {
    if (Date.now() - touchedAt < 500) return; // ignore ghost click after touch
    e.stopPropagation();
    handler();
  });
}

// On mobile the pop-up dropdown proved unreliable (clipped by the controls
// bar and .left panel however it was positioned), so the speed button simply
// cycles through the steps on each tap: 0.25 -> 0.5 -> 1 -> 2 -> 4 -> 6 -> ...
// Desktop keeps the dropdown.
const SPEED_STEPS = [0.25, 0.5, 1, 2, 4, 6];
function cycleSpeed() {
  const cur = parseFloat(speedBtn.textContent) || 1;
  let idx = SPEED_STEPS.indexOf(cur);
  idx = (idx + 1) % SPEED_STEPS.length;
  const mult = SPEED_STEPS[idx];
  animationSpeed = mult * 0.5;
  speedBtn.textContent = mult + 'x';
}

onTap(speedBtn, () => {
  if (isMobileDevice) { cycleSpeed(); return; }
  setSpeedOpen(!isSpeedOpen());
});
document.querySelectorAll('#speedDropdown button').forEach(btn => {
  onTap(btn, () => chooseSpeed(btn));
});

// Close when interacting outside the button/dropdown (touch and mouse)
function closeSpeedIfOutside(e) {
  if (isSpeedOpen() && !speedBtn.contains(e.target) && !speedDropdown.contains(e.target)) {
    setSpeedOpen(false);
  }
}
document.addEventListener('click', closeSpeedIfOutside);
document.addEventListener('touchend', closeSpeedIfOutside);

// Mobile: Press-and-hold zoom functionality
let zoomInterval = null;
let isZooming = false;

function performZoom(direction) {
  // driving VIPER: + / - move the chase camera in and out (rover-look.js)
  if (roverPOVMode && window.__roverLook) { window.__roverLook.zoom(direction); return; }
  if (moonSurfaceActive) {
    const dir = new THREE.Vector3(0, 0, 0).sub(moonCamera.position).normalize();
    moonCamera.position.add(dir.multiplyScalar(direction * 3));
    const distance = moonCamera.position.length();
    if (distance < 3) {
      moonCamera.position.normalize().multiplyScalar(3);
    } else if (distance > 150) {
      moonCamera.position.normalize().multiplyScalar(150);
    }
  } else {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const distance = camera.position.length();
    const currentTarget = camera.position.clone().add(dir.multiplyScalar(distance * 0.3));
    const offset = new THREE.Vector3().subVectors(camera.position, currentTarget);
    offset.multiplyScalar(direction > 0 ? 0.85 : 1.15);
    const len = offset.length();
    if (len < 10) offset.normalize().multiplyScalar(10);
    if (len > 1200) offset.normalize().multiplyScalar(1200);
    camera.position.copy(currentTarget).add(offset);
    camera.lookAt(currentTarget);
  }
}

function startZoom(direction) {
  if (isZooming) return;
  isZooming = true;
  performZoom(direction); // Immediate zoom on press
  zoomInterval = setInterval(() => performZoom(direction), 50); // Continuous zoom
}

function stopZoom() {
  if (zoomInterval) {
    clearInterval(zoomInterval);
    zoomInterval = null;
  }
  isZooming = false;
}

const btnZoomIn = document.getElementById('btnZoomIn');
const btnZoomOut = document.getElementById('btnZoomOut');

// Mobile: Press-and-hold support
if (isMobileDevice) {
  btnZoomIn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    startZoom(1);
  });
  btnZoomIn.addEventListener('touchend', (e) => {
    e.preventDefault();
    stopZoom();
  });
  btnZoomIn.addEventListener('touchcancel', (e) => {
    e.preventDefault();
    stopZoom();
  });
  
  btnZoomOut.addEventListener('touchstart', (e) => {
    e.preventDefault();
    startZoom(-1);
  });
  btnZoomOut.addEventListener('touchend', (e) => {
    e.preventDefault();
    stopZoom();
  });
  btnZoomOut.addEventListener('touchcancel', (e) => {
    e.preventDefault();
    stopZoom();
  });
}

// Desktop: press-and-hold to keep zooming. startZoom() zooms once
// immediately on mousedown, so a quick click still zooms exactly one step;
// holding repeats every 50ms until release. mouseleave stops a held zoom
// if the cursor slides off the button.
if (!isMobileDevice) {
  [[btnZoomIn, 1], [btnZoomOut, -1]].forEach(([btn, dir]) => {
    btn.addEventListener('mousedown', (e) => { e.preventDefault(); startZoom(dir); });
    btn.addEventListener('mouseup', stopZoom);
    btn.addEventListener('mouseleave', stopZoom);
  });
}

// currentTarget, not target: this button wraps an <svg>, so a click usually
// lands on the svg/path and e.target is that child — the .active class went
// onto the SVG instead of the button, which is why the highlight only
// appeared on a later click. btnPan is a text glyph, so it never showed the
// bug.
document.getElementById('btnRotate').addEventListener('click', e => {
  rotateMode = true;
  panMode = false;
  e.currentTarget.classList.add('active');
  document.getElementById('btnPan').classList.remove('active');
  // Removed automatic view rotation - view should not move when selecting button
});

document.getElementById('btnPan').addEventListener('click', e => {
  panMode = true;
  rotateMode = false;
  e.currentTarget.classList.add('active');
  document.getElementById('btnRotate').classList.remove('active');
});


// Cheap half of a resize: the projection only. Safe every frame.
function fitCameras() {
  const width = leftPanel.clientWidth;
  const height = leftPanel.clientHeight;
  // A hidden panel measures 0, and 0 height makes aspect Infinity, which puts
  // NaN through updateProjectionMatrix and leaves the scene blank FOREVER -
  // including after the panel comes back. Keep the last good matrix instead.
  if (!width || !height) return null;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  if (moonRenderer) {
    moonCamera.aspect = width / height;
    moonCamera.updateProjectionMatrix();
  }
  return [width, height];
}

function onWindowResize() {
  const size = fitCameras();
  if (!size) return;
  const [width, height] = size;
  // Desktop: both canvases are width/height 100% in CSS, so the drawing
  // buffer is resized without writing pixel sizes onto them (the false). The
  // CSS keeps each canvas exactly on the panel even while the buffer lags a
  // resize, which is what lets panelResized() below defer it. Phones keep
  // the inline sizes: their column layout reads the canvas height as content
  // size (see showDetail).
  if (isMobileDevice) {
    renderer.setSize(width, height);
    if (moonRenderer) moonRenderer.setSize(width, height);
  } else {
    renderer.domElement.style.width = renderer.domElement.style.height = '';
    renderer.setSize(width, height, false);
    if (moonRenderer) {
      moonRenderer.domElement.style.width = moonRenderer.domElement.style.height = '';
      moonRenderer.setSize(width, height, false);
    }
  }
}

window.addEventListener('resize', onWindowResize);

// The map also changes size without the window doing so: the divider drag,
// the 0.3 s flex transition when a publication opens, the phone's split
// stops. Following the panel keeps the scene centred under the toolbar.
//
// But a full resize every frame of a drag is what made the divider lag:
// renderer.setSize reallocates the drawing buffer, and cinematic.js
// reallocates the composer and its bloom mips in turn. Measured over a
// 60-move mouse drag: 245 renderer.setSize calls and 4344 render-target
// reallocations, about 17 per frame. So while the panel is moving only the
// projection follows it, each frame, and the CSS stretches the existing
// buffer to the new size, which keeps the proportions right because the
// aspect already matches. The buffers are reallocated once, 150 ms after
// the last change. Phones resize in discrete stops and keep the immediate
// path.
let resizeIdle = 0;
function panelResized() {
  if (isMobileDevice) { onWindowResize(); return; }
  fitCameras();
  clearTimeout(resizeIdle);
  resizeIdle = setTimeout(onWindowResize, 150);
}
new ResizeObserver(panelResized).observe(leftPanel);




// --- VIPER drive mode lifecycle -------------------------------------------
// Mission UI (HUD, intro, EXIT) appears only in drive mode. Entering saves
// the visitor's play/speed settings, forces play + 4x, and restores them on
// exit. EXIT MISSION returns to the Moon overview, not the solar system.
let savedSimState = null;

function applySpeedUI(mult) {
  animationSpeed = mult * 0.5; // same scaling as the speed dropdown
  const b = document.getElementById('btnSpeed');
  if (b) b.textContent = mult + 'x';
}

// Save the visitor's play/speed settings once (entering the Moon), force
// play + 4x for the whole surface stay, restore only when leaving the Moon.
function saveSimStateOnce() {
  if (savedSimState) return;
  savedSimState = {
    paused: pausedPlanets,
    animating: isAnimating,
    speed: animationSpeed,
    speedLabel: document.getElementById('btnSpeed') ? document.getElementById('btnSpeed').textContent : '1x'
  };
}

function forcePlayFast() {
  pausedPlanets = false;
  isAnimating = true;
  document.getElementById('btnPause').className = 'is-pause';
  applySpeedUI(6);
}

// Overview camera for the lunar surface: centered on Starship, far enough
// back that VIPER's patrol circle and LRO's passes stay in frame.
function frameMoonOverview() {
  if (!moonCamera || !moonStarship) return;
  const sp = moonStarship.position;
  moonCamera.position.set(sp.x + 38, sp.y + 17, sp.z + 46);
  moonCamera.lookAt(sp.x, sp.y + 6, sp.z);
}

function restoreSimState() {
  if (!savedSimState) return;
  pausedPlanets = savedSimState.paused;
  isAnimating = savedSimState.animating;
  animationSpeed = savedSimState.speed;
  document.getElementById('btnPause').className = savedSimState.paused ? 'is-play' : 'is-pause';
  const b = document.getElementById('btnSpeed');
  if (b) b.textContent = savedSimState.speedLabel;
  savedSimState = null;
}

function enterRoverMode() {
  if (!moonSurfaceActive) zoomToBody('Moon');
  if (roverPOVMode) return;
  roverPOVMode = true;
  viperManualControl = true;

  // Clear any selection glow left on the rover so it drives with its real
  // textured materials, not stuck bright white (belt-and-braces with the
  // mobile mousemove guard).
  if (moonViper) eachEmissiveMaterial(moonViper, restoreEmissive);

  saveSimStateOnce();
  forcePlayFast();

  MoonMission.showMission(exitRoverToMoon);
  if (!isMobileDevice) {
    const legend = document.getElementById('legendText');
    if (legend) legend.classList.remove('active');
  }
  if (isMobileDevice) toggleRoverControls(true);
  if (window.moonRocks) window.moonRocks.forEach(rock => { rock.visible = true; });

  if (moonViper) {
    const roverPos = moonViper.position.clone();
    const roverForward = new THREE.Vector3(0, 0, -1).applyQuaternion(moonViper.quaternion);
    const cameraPos = roverPos.clone().sub(roverForward.multiplyScalar(5)).add(new THREE.Vector3(0, 2, 0));
    moonCamera.position.copy(cameraPos);
    moonCamera.lookAt(roverPos.clone().add(new THREE.Vector3(0, 1, 0)));
  }
}

function leaveRoverMode() {
  roverPOVMode = false;
  viperManualControl = false;
  MoonMission.hideMission();
  toggleRoverControls(false);
  if (window.moonRocks) window.moonRocks.forEach(rock => { rock.visible = false; });
  // play/speed stay forced while on the Moon; restoreSimState() runs on
  // every path that leaves the surface
}

function exitRoverToMoon() {
  leaveRoverMode();
  // back to the Starship-centered overview, still on the surface
  frameMoonOverview();
}

function exitMoonMission() {
  leaveRoverMode();
  moonSurfaceActive = false;
        restoreSimState();
  document.getElementById('moonSurface').classList.remove('active');
  MoonMission.hideMission();
  toggleRoverControls(false);
  if (window.moonRocks) window.moonRocks.forEach(rock => { rock.visible = false; });
  const earthPub = PUBS.find(p => p.body === 'Earth');
  if (earthPub) {
    showDetail(earthPub);
    highlightPublication('Earth');
    setTimeout(() => zoomToBody('Earth'), 100);
  }
}

// Keyboard controls for VIPER rover in Moon view.
// Keys set held-state flags consumed by the physics step each frame
// (velocity + inertia in moon-mission.js) instead of teleporting the rover.
let roverBoost = false;
const KEY_TO_DIR = { ArrowUp: 'forward', ArrowDown: 'backward', ArrowLeft: 'left', ArrowRight: 'right' };

document.addEventListener('keydown', e => {
  if (!moonSurfaceActive || !moonViper) return;
  if (e.key === ' ') {
    e.preventDefault(); // prevent page scroll
    roverBoost = true;
    return;
  }
  const dir = KEY_TO_DIR[e.key];
  if (dir) {
    e.preventDefault();
    viperManualControl = true;
    roverState[dir] = true;
  }
});

document.addEventListener('keyup', e => {
  if (e.key === ' ') roverBoost = false;
  const dir = KEY_TO_DIR[e.key];
  if (dir) roverState[dir] = false;
  if (e.key.startsWith('Arrow') && !roverPOVMode) {
    // Allow automatic control to resume after a delay only if not in POV mode
    setTimeout(() => {
      viperManualControl = false;
    }, 5000);
  }
});


renderPublications();

// Load stage 3 (order in planets-real.js): the figures further down the list
// load once the coarse solar system is in, or as soon as the list is
// scrolled, whichever comes first; then the 2k planet maps may start.
(function releaseFigures() {
  const list = document.getElementById('pubsList');
  let released = false;
  function release() {
    if (released) return;
    released = true;
    const imgs = [...list.querySelectorAll('img[data-src]')];
    let left = imgs.length;
    if (!left) return PlanetsReal.stage('pubs');
    imgs.forEach(img => {
      let counted = false;   // the placeholder fallback fires a second event
      const done = () => { if (!counted) { counted = true; if (--left === 0) PlanetsReal.stage('pubs'); } };
      img.addEventListener('load', done);
      img.addEventListener('error', done);
      img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
    });
  }
  PlanetsReal.onStage('coarse', release, 8000);
  list.addEventListener('scroll', release, { once: true, passive: true });
})();

// ---- deep links: ?p=<id> -------------------------------------------------
// Every entry already carries a stable id ("isu", "swot", "rover", ...), so a
// URL can name one and a reviewer lands on that project instead of hunting it
// among 24 clickable bodies. Opening a project also writes its id into the
// address bar, so a shareable link is just whatever is on screen: no URL has
// to be built by hand.
function setProjectParam(id) {
  try {
    const u = new URL(location.href);
    if (id) u.searchParams.set('p', id); else u.searchParams.delete('p');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch (_) {}            // never let a URL edit break opening a project
}

function openProjectById(id) {
  if (id === ABOUT_ME.id) { showAbout(); return true; }
  const pub = PUBS.find(p => p.id === id);
  if (!pub) return false;
  showDetail(pub);
  if (pub.body) {
    highlightPublication(pub.body);
    zoomToBody(pub.body);
  }
  return true;
}

// Deliberately on load, not here: camera.js and framing.js wrap zoomToBody and
// place the opening view after app.js has run, so a flight started now would
// be overwritten by the initial framing a moment later.
addEventListener('load', () => {
  const want = new URLSearchParams(location.search).get('p');
  if (want) setTimeout(() => openProjectById(want), 700);
});

setTimeout(() => initMoonSurface(), 500);

let globalFontScale = 1.1;
function changeGlobalTextSize(delta) {
    globalFontScale = Math.max(0.8, Math.min(1.8, globalFontScale + delta));
    document.documentElement.style.setProperty('--list-font-scale', globalFontScale);
    
    if (typeof onWindowResize === 'function') onWindowResize();
}

// --- ROVER CONTROL LOGIC ---

// State for continuous movement
const roverState = {
    forward: false,
    backward: false,
    left: false,
    right: false
};

// Function to toggle control visibility
function toggleRoverControls(showRover) {
    const stdControls = document.getElementById('standardControls');
    const rovControls = document.getElementById('roverControls');
    
    if (showRover) {
        stdControls.style.display = 'none';
        rovControls.style.display = 'flex';
    } else {
        stdControls.style.display = 'flex';
        rovControls.style.display = 'none';
    }
}

// Attach listeners to Rover Buttons
['btnRoverForward', 'btnRoverBackward', 'btnRoverLeft', 'btnRoverRight'].forEach(id => {
    const btn = document.getElementById(id);
    const direction = id.replace('btnRover', '').toLowerCase(); // forward, backward, left, right
    
    // Touch Start (Mobile) & Mouse Down (Desktop)
    const startMove = (e) => {
        e.preventDefault(); 
        roverState[direction] = true;
        viperManualControl = true;
    };
    
    // Touch End & Mouse Up
    const stopMove = (e) => {
        e.preventDefault();
        roverState[direction] = false;
    };

    btn.addEventListener('touchstart', startMove, {passive: false});
    btn.addEventListener('touchend', stopMove);
    btn.addEventListener('mousedown', startMove);
    btn.addEventListener('mouseup', stopMove);
    btn.addEventListener('mouseleave', stopMove);
});



