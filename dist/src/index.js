import { Obj3D } from './Obj3D.js';
import { CvZbuf } from './CvZbuf.js';
let canvas;
let graphics;
let cv;
let obj;
// Mechanism vars
let mechanismEnabled = true;
let pinzaCurrentAngle = 0;
let pinzaTargetAngle = 0;
// Camera pan vars
let camVTheta = 0;
let camVPhi = 0;
// Mouse manipulation
let Pix, Piy;
let Pfx, Pfy;
let flag = false;
function init() {
    var _a;
    canvas = document.getElementById('circlechart');
    graphics = canvas.getContext('2d');
    canvas.addEventListener('mousedown', (e) => { Pix = e.offsetX; Piy = e.offsetY; flag = true; });
    canvas.addEventListener('mouseup', () => { flag = false; });
    canvas.addEventListener('mouseleave', () => { flag = false; });
    canvas.addEventListener('mousemove', (e) => {
        if (flag && obj) {
            Pfx = e.offsetX;
            Pfy = e.offsetY;
            vp(-(Pfx - Pix) * 0.01, (Pfy - Piy) * 0.01, 1);
            Pix = Pfx;
            Piy = Pfy;
        }
    });
    // Mouse wheel zoom
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (!obj)
            return;
        vp(0, 0, e.deltaY < 0 ? 0.9 : 1.1);
    });
    setupUI();
    // Resize
    window.addEventListener('resize', resizeCanvas);
    setTimeout(resizeCanvas, 100);
    // Load pinza by default
    cv = new CvZbuf(graphics, canvas);
    Promise.all([
        fetch('pinza_base.txt').then(r => r.text()),
        fetch('pinza_movil.txt').then(r => r.text())
    ]).then(([baseData, movilData]) => {
        let baseObj = new Obj3D();
        let movilObj = new Obj3D();
        if (baseObj.read(baseData) && movilObj.read(movilData)) {
            // Sleek default colors for mechanical parts
            baseObj.baseColorR = 80;
            baseObj.baseColorG = 80;
            baseObj.baseColorB = 90;
            movilObj.baseColorR = 234;
            movilObj.baseColorG = 88;
            movilObj.baseColorB = 12; // Accent Orange for movable part!
            // Setup pivot for movil part
            movilObj.localRotAxisX = 0;
            movilObj.localRotAxisY = 0;
            movilObj.localRotAxisZ = 1;
            cv.addObj(baseObj);
            cv.addObj(movilObj);
            obj = baseObj; // Target for light/camera properties usually the first object
            // Default lighting
            obj.sunX = 1.5;
            obj.sunY = 2.0;
            obj.sunZ = 1.2;
            updateStats();
            requestAnimationFrame(animateMechanism);
        }
    });
    // File Loader
    (_a = document.getElementById('file-input')) === null || _a === void 0 ? void 0 : _a.addEventListener('change', leerArchivo, false);
}
function leerArchivo(e) {
    var archivo = e.target.files[0];
    if (!archivo)
        return;
    document.getElementById('file-name-display').innerText = archivo.name;
    var lector = new FileReader();
    lector.onload = function (e) {
        var contenido = e.target.result;
        obj = new Obj3D();
        if (obj.read(contenido)) {
            cv = new CvZbuf(graphics, canvas);
            obj.baseColorR = 234;
            obj.baseColorG = 88;
            obj.baseColorB = 12;
            cv.addObj(obj);
            updateStats();
            cv.paint();
        }
    };
    lector.readAsText(archivo);
}
function updateStats() {
    let totalV = 0, totalP = 0;
    cv.getObjs().forEach(o => {
        totalV += o.w.length - 1;
        totalP += o.getPolyList().length;
    });
    const statVerts = document.getElementById('stat-verts');
    if (statVerts)
        statVerts.innerText = totalV.toString();
    const statTris = document.getElementById('stat-tris');
    if (statTris)
        statTris.innerText = totalP.toString();
}
function vp(dTheta, dPhi, fRho) {
    if (cv && cv.getObjs().length > 0) {
        cv.getObjs().forEach(o => o.vp(cv, dTheta, dPhi, fRho));
    }
}
function resizeCanvas() {
    const container = document.querySelector('.canvas-wrapper');
    if (container && canvas) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
    }
}
function setupUI() {
    const btnPhysics = document.getElementById('btn-physics');
    if (btnPhysics) {
        btnPhysics.addEventListener('click', () => {
            mechanismEnabled = !mechanismEnabled;
            btnPhysics.innerText = mechanismEnabled ? "MECANISMO: ON" : "MECANISMO: OFF";
            if (!mechanismEnabled)
                btnPhysics.classList.remove('active');
            else
                btnPhysics.classList.add('active');
        });
    }
    const bindSlider = (id, callback) => {
        const el = document.getElementById(`input-${id}`);
        if (el)
            el.addEventListener('input', (e) => callback(e.target.value));
    };
    bindSlider('apertura', v => {
        pinzaTargetAngle = parseFloat(v);
        const valEl = document.getElementById('val-apertura');
        if (valEl)
            valEl.innerText = `${v}°`;
    });
    bindSlider('eyeZ', v => { if (obj)
        obj.rho = obj.rhoMin * parseFloat(v); });
    bindSlider('fov', v => { if (obj)
        obj.zoomMultiplier = 38.0 / parseFloat(v); });
    bindSlider('luzX', v => { if (obj)
        obj.sunX = parseFloat(v); });
    bindSlider('luzY', v => { if (obj)
        obj.sunY = parseFloat(v); });
    bindSlider('luzZ', v => { if (obj)
        obj.sunZ = parseFloat(v); });
    const wireframeCheck = document.getElementById('input-wireframe');
    if (wireframeCheck) {
        wireframeCheck.addEventListener('change', (e) => {
            if (cv)
                cv.isWireframe = e.target.checked;
        });
    }
    // Colors
    const swatches = document.querySelectorAll('.color-swatch');
    swatches.forEach((swatch) => {
        swatch.addEventListener('click', (e) => {
            swatches.forEach(s => s.classList.remove('active'));
            swatch.classList.add('active');
            const rgbStr = window.getComputedStyle(swatch).backgroundColor;
            const match = rgbStr.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
            if (match && cv && cv.getObjs().length > 0) {
                // Change color of the first object (base)
                cv.getObjs()[0].baseColorR = parseInt(match[1]);
                cv.getObjs()[0].baseColorG = parseInt(match[2]);
                cv.getObjs()[0].baseColorB = parseInt(match[3]);
            }
        });
    });
    // D-PAD
    const bindDPad = (id, dt, dp) => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.addEventListener('mousedown', () => { camVTheta = dt; camVPhi = dp; });
            btn.addEventListener('mouseup', () => { camVTheta = 0; camVPhi = 0; });
            btn.addEventListener('mouseleave', () => { camVTheta = 0; camVPhi = 0; });
            btn.addEventListener('touchstart', (e) => { e.preventDefault(); camVTheta = dt; camVPhi = dp; });
            btn.addEventListener('touchend', (e) => { e.preventDefault(); camVTheta = 0; camVPhi = 0; });
        }
    };
    bindDPad('btn-rot-left', -0.05, 0);
    bindDPad('btn-rot-right', 0.05, 0);
    bindDPad('btn-rot-up', 0, 0.05); // Phi is vertical rotation
    bindDPad('btn-rot-down', 0, -0.05);
}
function animateMechanism() {
    if (cv && cv.getObjs().length > 0) {
        // Animate camera pan if DPad is active
        if (camVTheta !== 0 || camVPhi !== 0) {
            vp(camVTheta, camVPhi, 1);
        }
        // Animate Mechanism (if we have a movil part, i.e. 2nd object)
        if (mechanismEnabled && cv.getObjs().length > 1) {
            let movil = cv.getObjs()[1];
            let currentDeg = pinzaCurrentAngle;
            if (currentDeg < pinzaTargetAngle) {
                currentDeg += 1.5;
                if (currentDeg > pinzaTargetAngle)
                    currentDeg = pinzaTargetAngle;
            }
            else if (currentDeg > pinzaTargetAngle) {
                currentDeg -= 1.5;
                if (currentDeg < pinzaTargetAngle)
                    currentDeg = pinzaTargetAngle;
            }
            if (pinzaCurrentAngle !== currentDeg) {
                pinzaCurrentAngle = currentDeg;
                movil.localRotAngle = pinzaCurrentAngle * Math.PI / 180;
            }
        }
        cv.paint();
    }
    requestAnimationFrame(animateMechanism);
}
window.addEventListener('load', init);
