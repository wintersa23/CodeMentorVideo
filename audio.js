class AudioCapture {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.frequencyData = null;
        this.isActive = false;
        this.volume = 0;
        this.smoothVolume = 0;
        this.dominantFrequency = 0;
        this.frequencyBands = new Float32Array(8);
        this.smoothBands = new Float32Array(8);
    }

    async start() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });

            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const source = this.audioContext.createMediaStreamSource(stream);

            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 2048;
            this.analyser.smoothingTimeConstant = 0.8;

            source.connect(this.analyser);

            const bufferLength = this.analyser.frequencyBinCount;
            this.dataArray = new Uint8Array(bufferLength);
            this.frequencyData = new Uint8Array(bufferLength);

            this.isActive = true;
            this._analyze();
            return true;
        } catch (err) {
            console.error('Microphone access error:', err);
            return false;
        }
    }

    _analyze() {
        if (!this.isActive) return;

        this.analyser.getByteTimeDomainData(this.dataArray);
        this.analyser.getByteFrequencyData(this.frequencyData);

        // Calculate volume (RMS)
        let sum = 0;
        for (let i = 0; i < this.dataArray.length; i++) {
            const val = (this.dataArray[i] - 128) / 128;
            sum += val * val;
        }
        this.volume = Math.sqrt(sum / this.dataArray.length);
        this.smoothVolume += (this.volume - this.smoothVolume) * 0.15;

        // Calculate frequency bands
        const bandSize = Math.floor(this.frequencyData.length / 8);
        for (let b = 0; b < 8; b++) {
            let bandSum = 0;
            for (let i = b * bandSize; i < (b + 1) * bandSize; i++) {
                bandSum += this.frequencyData[i];
            }
            this.frequencyBands[b] = bandSum / bandSize / 255;
            this.smoothBands[b] += (this.frequencyBands[b] - this.smoothBands[b]) * 0.2;
        }

        // Find dominant frequency
        let maxVal = 0;
        let maxIndex = 0;
        for (let i = 0; i < this.frequencyData.length; i++) {
            if (this.frequencyData[i] > maxVal) {
                maxVal = this.frequencyData[i];
                maxIndex = i;
            }
        }
        const nyquist = this.audioContext.sampleRate / 2;
        this.dominantFrequency = (maxIndex / this.frequencyData.length) * nyquist;

        requestAnimationFrame(() => this._analyze());
    }

    getVolume() {
        return this.smoothVolume;
    }

    getRawVolume() {
        return this.volume;
    }

    getBands() {
        return this.smoothBands;
    }

    getDominantFrequency() {
        return this.dominantFrequency;
    }

    getFrequencyData() {
        return this.frequencyData;
    }
}
