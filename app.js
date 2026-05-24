const canvas = document.getElementById('canvas');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('startBtn');
const infoPanel = document.getElementById('info-panel');
const volumeBar = document.getElementById('volume-bar');
const freqValue = document.getElementById('freq-value');

const audio = new AudioCapture();
const network = new NeuralNetwork(canvas);

let isRunning = false;

window.addEventListener('resize', () => {
    network.resize();
});

startBtn.addEventListener('click', async () => {
    const success = await audio.start();
    if (success) {
        overlay.classList.add('hidden');
        infoPanel.classList.add('visible');
        isRunning = true;
        animate();
    } else {
        startBtn.textContent = 'Ошибка доступа к микрофону';
        startBtn.style.background = 'linear-gradient(135deg, #ff006e, #ff4444)';
    }
});

function animate() {
    if (!isRunning) return;

    const volume = audio.getVolume();
    const rawVolume = audio.getRawVolume();
    const bands = audio.getBands();
    const freq = audio.getDominantFrequency();

    network.update({
        volume: volume,
        rawVolume: rawVolume,
        bands: bands,
        frequency: freq
    });

    network.draw();

    // Update UI
    const volumePercent = Math.min(volume * 500, 100);
    volumeBar.style.width = volumePercent + '%';
    freqValue.textContent = Math.round(freq);

    requestAnimationFrame(animate);
}

// Initial draw (idle state)
network.update({
    volume: 0,
    rawVolume: 0,
    bands: new Float32Array(8),
    frequency: 0
});
network.draw();
