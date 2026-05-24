class NeuralNetwork {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.layers = [];
        this.connections = [];
        this.particles = [];
        this.time = 0;
        this.pulseWaves = [];

        this.resize();
        this._buildNetwork();
    }

    resize() {
        this.canvas.width = window.innerWidth * window.devicePixelRatio;
        this.canvas.height = window.innerHeight * window.devicePixelRatio;
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        if (this.layers.length > 0) {
            this._buildNetwork();
        }
    }

    _buildNetwork() {
        this.layers = [];
        this.connections = [];

        // Neural network layer structure
        const layerSizes = [6, 10, 14, 12, 10, 8, 6];
        const numLayers = layerSizes.length;
        const layerSpacing = this.width / (numLayers + 1);

        for (let l = 0; l < numLayers; l++) {
            const layer = [];
            const numNodes = layerSizes[l];
            const nodeSpacing = this.height / (numNodes + 1);

            for (let n = 0; n < numNodes; n++) {
                layer.push({
                    x: layerSpacing * (l + 1),
                    y: nodeSpacing * (n + 1),
                    baseRadius: 5 + Math.random() * 3,
                    radius: 6,
                    activation: 0,
                    smoothActivation: 0,
                    phase: Math.random() * Math.PI * 2,
                    pulseSpeed: 0.5 + Math.random() * 1.5,
                    hue: 190 + l * 25,
                    layer: l,
                    index: n,
                    velocityX: 0,
                    velocityY: 0,
                    baseX: 0,
                    baseY: 0,
                    glowIntensity: 0
                });
            }

            // Store base positions
            layer.forEach(node => {
                node.baseX = node.x;
                node.baseY = node.y;
            });

            this.layers.push(layer);
        }

        // Create connections between adjacent layers
        for (let l = 0; l < numLayers - 1; l++) {
            for (let i = 0; i < this.layers[l].length; i++) {
                for (let j = 0; j < this.layers[l + 1].length; j++) {
                    // Connect with probability based on distance
                    const dy = Math.abs(
                        this.layers[l][i].y - this.layers[l + 1][j].y
                    );
                    const maxDist = this.height * 0.5;
                    if (dy < maxDist && Math.random() < 0.6) {
                        this.connections.push({
                            from: this.layers[l][i],
                            to: this.layers[l + 1][j],
                            weight: Math.random(),
                            signal: 0,
                            smoothSignal: 0,
                            opacity: 0.05 + Math.random() * 0.1
                        });
                    }
                }
            }
        }
    }

    update(audioData) {
        this.time += 0.016;

        const volume = audioData.volume;
        const bands = audioData.bands;
        const rawVolume = audioData.rawVolume;

        // Trigger pulse wave on loud sounds
        if (rawVolume > 0.15) {
            if (this.pulseWaves.length < 3) {
                this.pulseWaves.push({
                    x: this.layers[0][0].x,
                    progress: 0,
                    intensity: rawVolume,
                    speed: 0.8 + rawVolume * 2
                });
            }
        }

        // Update pulse waves
        this.pulseWaves = this.pulseWaves.filter(wave => {
            wave.progress += wave.speed * 0.016;
            return wave.progress < 1;
        });

        // Update nodes
        for (let l = 0; l < this.layers.length; l++) {
            const layer = this.layers[l];
            const bandIndex = Math.min(l, bands.length - 1);
            const bandValue = bands[bandIndex] || 0;

            for (let n = 0; n < layer.length; n++) {
                const node = layer[n];

                // Activation from audio
                const layerActivation = bandValue * 2 + volume * 3;
                const nodePhase = Math.sin(this.time * node.pulseSpeed + node.phase);
                node.activation = layerActivation * (0.5 + 0.5 * nodePhase);
                node.smoothActivation += (node.activation - node.smoothActivation) * 0.12;

                // Radius reacts to activation
                node.radius = node.baseRadius + node.smoothActivation * 12;

                // Glow intensity
                node.glowIntensity += (node.smoothActivation - node.glowIntensity) * 0.1;

                // Node movement - organic floating + voice reaction
                const floatX = Math.sin(this.time * 0.3 + node.phase) * 3;
                const floatY = Math.cos(this.time * 0.4 + node.phase * 1.3) * 3;
                const voiceDisplaceX = Math.sin(this.time * 2 + node.phase) * volume * 30;
                const voiceDisplaceY = Math.cos(this.time * 2.5 + node.phase) * volume * 20;

                node.x = node.baseX + floatX + voiceDisplaceX;
                node.y = node.baseY + floatY + voiceDisplaceY;

                // Pulse wave activation
                for (const wave of this.pulseWaves) {
                    const normalizedX = (node.x - this.layers[0][0].x) /
                        (this.layers[this.layers.length - 1][0].x - this.layers[0][0].x);
                    const dist = Math.abs(normalizedX - wave.progress);
                    if (dist < 0.15) {
                        const pulseEffect = (1 - dist / 0.15) * wave.intensity;
                        node.smoothActivation = Math.max(node.smoothActivation, pulseEffect);
                        node.radius += pulseEffect * 8;
                        node.glowIntensity = Math.max(node.glowIntensity, pulseEffect);
                    }
                }
            }
        }

        // Update connections
        for (const conn of this.connections) {
            const avgActivation = (conn.from.smoothActivation + conn.to.smoothActivation) / 2;
            conn.signal = avgActivation;
            conn.smoothSignal += (conn.signal - conn.smoothSignal) * 0.15;
        }

        // Spawn particles on active connections
        if (volume > 0.05) {
            const activeConns = this.connections.filter(c => c.smoothSignal > 0.2);
            const spawnCount = Math.min(Math.floor(volume * 15), 5);
            for (let i = 0; i < spawnCount && activeConns.length > 0; i++) {
                const conn = activeConns[Math.floor(Math.random() * activeConns.length)];
                this.particles.push({
                    fromX: conn.from.x,
                    fromY: conn.from.y,
                    toX: conn.to.x,
                    toY: conn.to.y,
                    progress: 0,
                    speed: 0.5 + Math.random() * 2,
                    size: 1.5 + Math.random() * 2.5,
                    hue: conn.from.hue,
                    opacity: 0.6 + Math.random() * 0.4
                });
            }
        }

        // Update particles
        this.particles = this.particles.filter(p => {
            p.progress += p.speed * 0.016;
            return p.progress < 1;
        });

        // Limit particles
        if (this.particles.length > 300) {
            this.particles = this.particles.slice(-300);
        }
    }

    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        // Background gradient
        const bgGrad = ctx.createRadialGradient(
            this.width / 2, this.height / 2, 0,
            this.width / 2, this.height / 2, this.width * 0.7
        );
        bgGrad.addColorStop(0, '#0d0d2b');
        bgGrad.addColorStop(1, '#050510');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, this.width, this.height);

        // Draw connections
        for (const conn of this.connections) {
            const signal = conn.smoothSignal;
            const baseOpacity = conn.opacity;
            const activeOpacity = baseOpacity + signal * 0.6;

            ctx.beginPath();
            ctx.moveTo(conn.from.x, conn.from.y);

            // Curved connections
            const midX = (conn.from.x + conn.to.x) / 2;
            const midY = (conn.from.y + conn.to.y) / 2;
            const curveOffset = Math.sin(this.time + conn.weight * 10) * 10 * signal;
            ctx.quadraticCurveTo(midX + curveOffset, midY + curveOffset, conn.to.x, conn.to.y);

            const hue = conn.from.hue + signal * 30;
            const lightness = 40 + signal * 30;
            ctx.strokeStyle = `hsla(${hue}, 80%, ${lightness}%, ${activeOpacity})`;
            ctx.lineWidth = 0.5 + signal * 2.5;
            ctx.stroke();
        }

        // Draw particles
        for (const p of this.particles) {
            const x = p.fromX + (p.toX - p.fromX) * p.progress;
            const y = p.fromY + (p.toY - p.fromY) * p.progress;
            const opacity = p.opacity * (1 - Math.abs(p.progress - 0.5) * 2);

            ctx.beginPath();
            ctx.arc(x, y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${p.hue}, 90%, 70%, ${opacity})`;
            ctx.fill();

            // Particle glow
            const glowGrad = ctx.createRadialGradient(x, y, 0, x, y, p.size * 4);
            glowGrad.addColorStop(0, `hsla(${p.hue}, 90%, 70%, ${opacity * 0.4})`);
            glowGrad.addColorStop(1, `hsla(${p.hue}, 90%, 70%, 0)`);
            ctx.beginPath();
            ctx.arc(x, y, p.size * 4, 0, Math.PI * 2);
            ctx.fillStyle = glowGrad;
            ctx.fill();
        }

        // Draw nodes
        for (const layer of this.layers) {
            for (const node of layer) {
                const act = node.smoothActivation;
                const hue = node.hue + act * 40;
                const saturation = 70 + act * 30;
                const lightness = 45 + act * 35;

                // Outer glow
                if (node.glowIntensity > 0.05) {
                    const glowSize = node.radius * (3 + node.glowIntensity * 6);
                    const glowGrad = ctx.createRadialGradient(
                        node.x, node.y, node.radius * 0.5,
                        node.x, node.y, glowSize
                    );
                    glowGrad.addColorStop(0, `hsla(${hue}, ${saturation}%, ${lightness}%, ${node.glowIntensity * 0.5})`);
                    glowGrad.addColorStop(0.5, `hsla(${hue}, ${saturation}%, ${lightness}%, ${node.glowIntensity * 0.15})`);
                    glowGrad.addColorStop(1, `hsla(${hue}, ${saturation}%, ${lightness}%, 0)`);
                    ctx.beginPath();
                    ctx.arc(node.x, node.y, glowSize, 0, Math.PI * 2);
                    ctx.fillStyle = glowGrad;
                    ctx.fill();
                }

                // Node body
                const nodeGrad = ctx.createRadialGradient(
                    node.x - node.radius * 0.3, node.y - node.radius * 0.3, 0,
                    node.x, node.y, node.radius
                );
                nodeGrad.addColorStop(0, `hsla(${hue}, ${saturation}%, ${lightness + 20}%, 1)`);
                nodeGrad.addColorStop(0.7, `hsla(${hue}, ${saturation}%, ${lightness}%, 0.9)`);
                nodeGrad.addColorStop(1, `hsla(${hue}, ${saturation}%, ${lightness - 10}%, 0.8)`);

                ctx.beginPath();
                ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
                ctx.fillStyle = nodeGrad;
                ctx.fill();

                // Inner highlight
                ctx.beginPath();
                ctx.arc(node.x - node.radius * 0.25, node.y - node.radius * 0.25,
                    node.radius * 0.35, 0, Math.PI * 2);
                ctx.fillStyle = `hsla(${hue}, 50%, 90%, ${0.3 + act * 0.3})`;
                ctx.fill();
            }
        }

        // Draw pulse wave rings
        for (const wave of this.pulseWaves) {
            const x = this.layers[0][0].x +
                (this.layers[this.layers.length - 1][0].x - this.layers[0][0].x) * wave.progress;
            const ringRadius = 30 + wave.progress * 100;
            const opacity = (1 - wave.progress) * wave.intensity * 0.3;

            ctx.beginPath();
            ctx.arc(x, this.height / 2, ringRadius, 0, Math.PI * 2);
            ctx.strokeStyle = `hsla(200, 90%, 70%, ${opacity})`;
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }
}
