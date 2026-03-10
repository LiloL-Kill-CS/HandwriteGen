/* ====================================================
   HandwriteGen — Handwriting Generator Application
   ==================================================== */

(function () {
    'use strict';

    // ========================
    // CHARACTER SETS
    // ========================
    const CHAR_SETS = {
        lower: 'abcdefghijklmnopqrstuvwxyz'.split(''),
        upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        digit: '0123456789'.split(''),
        symbol: '.,;:!?\'"-()@#&+=/'.split('')
    };
    const ALL_CHARS = [...CHAR_SETS.lower, ...CHAR_SETS.upper, ...CHAR_SETS.digit, ...CHAR_SETS.symbol];

    // ========================
    // STATE
    // ========================
    const state = {
        currentMode: 'train',
        currentChar: 'a',
        currentFilter: 'lower',
        penSize: 3,
        penColor: '#1a1a2e',
        isDrawing: false,
        currentStroke: [],
        allStrokes: [],   // strokes on current canvas
        /** @type {Object<string, Array<{strokes: Array, bounds: {minX,minY,maxX,maxY}}>>} */
        charData: {},
        pages: [],
        currentPage: 0,
        totalPages: 1,
    };

    // ========================
    // DOM REFERENCES
    // ========================
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const els = {};
    function initDom() {
        els.navTrain = $('#nav-train');
        els.navGenerate = $('#nav-generate');
        els.modeTrain = $('#mode-train');
        els.modeGenerate = $('#mode-generate');
        els.charGrid = $('#char-grid');
        els.currentCharDisplay = $('#current-char-display');
        els.variantCount = $('#variant-count');
        els.trainedCount = $('#trained-count');
        els.totalChars = $('#total-chars');
        els.drawCanvas = $('#draw-canvas');
        els.penSize = $('#pen-size');
        els.penSizeDisplay = $('#pen-size-display');
        els.penColor = $('#pen-color');
        els.btnUndo = $('#btn-undo');
        els.btnClearCanvas = $('#btn-clear-canvas');
        els.btnSaveChar = $('#btn-save-char');
        els.variantsList = $('#variants-list');
        els.btnExportData = $('#btn-export-data');
        els.btnTriggerImport = $('#btn-trigger-import');
        els.btnImportData = $('#btn-import-data');
        els.btnClearAll = $('#btn-clear-all');
        // Generate
        els.textInput = $('#text-input');
        els.genFontSize = $('#gen-font-size');
        els.genFontSizeDisplay = $('#gen-font-size-display');
        els.genLetterSpacing = $('#gen-letter-spacing');
        els.genLetterSpacingDisplay = $('#gen-letter-spacing-display');
        els.genLineHeight = $('#gen-line-height');
        els.genLineHeightDisplay = $('#gen-line-height-display');
        els.genWordSpacing = $('#gen-word-spacing');
        els.genWordSpacingDisplay = $('#gen-word-spacing-display');
        els.genMargin = $('#gen-margin');
        els.genMarginDisplay = $('#gen-margin-display');
        els.genInkWeight = $('#gen-ink-weight');
        els.genInkWeightDisplay = $('#gen-ink-weight-display');
        els.genInkColor = $('#gen-ink-color');
        els.genShowLines = $('#gen-show-lines');
        els.genNaturalVariation = $('#gen-natural-variation');
        els.btnGenerate = $('#btn-generate');
        els.btnDownloadPdf = $('#btn-download-pdf');
        els.btnDownloadAll = $('#btn-download-all');
        els.paperPages = $('#paper-pages');
        els.paperScroll = $('#paper-scroll-container');
        els.pageIndicator = $('#page-indicator');
        els.btnPrevPage = $('#btn-prev-page');
        els.btnNextPage = $('#btn-next-page');
        els.toastContainer = $('#toast-container');

        els.totalChars.textContent = ALL_CHARS.length;
    }

    // ========================
    // LOCAL STORAGE
    // ========================
    const STORAGE_KEY = 'handwritegen_data';

    function saveData() {
        try {
            const serialized = {};
            for (const [ch, variants] of Object.entries(state.charData)) {
                serialized[ch] = variants.map(v => ({
                    strokes: v.strokes,
                    bounds: v.bounds
                }));
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify(serialized));
        } catch (e) {
            console.warn('Could not save data:', e);
        }
    }

    async function loadData() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                state.charData = JSON.parse(raw);
                console.log('[HandwriteGen] Loaded from localStorage:', Object.keys(state.charData).length, 'chars');
                return;
            }
        } catch (e) {
            console.warn('Could not load from localStorage:', e);
        }

        // Fallback: try fetching HandwriteGen_Profile.json from the server
        try {
            const res = await fetch('./HandwriteGen_Profile.json');
            if (res.ok) {
                const data = await res.json();
                state.charData = data;
                // Also save into localStorage for future use
                saveData();
                console.log('[HandwriteGen] Loaded from HandwriteGen_Profile.json:', Object.keys(state.charData).length, 'chars');
                toast('Data tulisan dimuat otomatis dari file profil! ✅', 'success');
            }
        } catch (e) {
            console.info('[HandwriteGen] No HandwriteGen_Profile.json found, starting fresh.');
        }
    }

    // ========================
    // TOAST
    // ========================
    function toast(msg, type = 'success') {
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        const icons = { success: '✅', error: '❌', warning: '⚠️' };
        el.innerHTML = `<span>${icons[type] || ''}</span><span>${msg}</span>`;
        els.toastContainer.appendChild(el);
        setTimeout(() => el.remove(), 3000);
    }

    // ========================
    // NAVIGATION
    // ========================
    function switchMode(mode) {
        state.currentMode = mode;
        $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
        els.modeTrain.classList.toggle('active', mode === 'train');
        els.modeGenerate.classList.toggle('active', mode === 'generate');
    }

    // ========================
    // CHARACTER GRID
    // ========================
    function renderCharGrid() {
        const chars = CHAR_SETS[state.currentFilter] || CHAR_SETS.lower;
        els.charGrid.innerHTML = '';
        chars.forEach(ch => {
            const cell = document.createElement('div');
            cell.className = 'char-cell';
            cell.textContent = ch;
            if (state.charData[ch] && state.charData[ch].length > 0) cell.classList.add('trained');
            if (ch === state.currentChar) cell.classList.add('active');
            cell.addEventListener('click', () => selectChar(ch));
            els.charGrid.appendChild(cell);
        });
        updateTrainedCount();
    }

    function selectChar(ch) {
        state.currentChar = ch;
        els.currentCharDisplay.textContent = ch;
        clearCanvas();
        renderCharGrid();
        renderVariants();
    }

    function updateTrainedCount() {
        let count = 0;
        ALL_CHARS.forEach(ch => {
            if (state.charData[ch] && state.charData[ch].length > 0) count++;
        });
        els.trainedCount.textContent = count;
    }

    // ========================
    // DRAWING CANVAS
    // ========================
    let drawCtx;

    function initCanvas() {
        const canvas = els.drawCanvas;
        drawCtx = canvas.getContext('2d');
        drawCtx.lineCap = 'round';
        drawCtx.lineJoin = 'round';

        // Pointer events (supports mouse + touch + pen)
        canvas.addEventListener('pointerdown', onPointerDown);
        canvas.addEventListener('pointermove', onPointerMove);
        canvas.addEventListener('pointerup', onPointerUp);
        canvas.addEventListener('pointerleave', onPointerUp);
    }

    function getCanvasPos(e) {
        const rect = els.drawCanvas.getBoundingClientRect();
        const scaleX = els.drawCanvas.width / rect.width;
        const scaleY = els.drawCanvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
            pressure: e.pressure || 0.5
        };
    }

    function onPointerDown(e) {
        e.preventDefault();
        state.isDrawing = true;
        const pos = getCanvasPos(e);
        state.currentStroke = [pos];
        drawCtx.beginPath();
        drawCtx.moveTo(pos.x, pos.y);
    }

    function onPointerMove(e) {
        if (!state.isDrawing) return;
        e.preventDefault();
        const pos = getCanvasPos(e);
        state.currentStroke.push(pos);

        // Smooth drawing with quadratic curve
        const len = state.currentStroke.length;
        if (len >= 2) {
            const prev = state.currentStroke[len - 2];
            const curr = pos;

            drawCtx.strokeStyle = state.penColor;
            drawCtx.lineWidth = state.penSize * (0.5 + pos.pressure);
            drawCtx.beginPath();
            drawCtx.moveTo(prev.x, prev.y);
            drawCtx.lineTo(curr.x, curr.y);
            drawCtx.stroke();
        }
    }

    function onPointerUp(e) {
        if (!state.isDrawing) return;
        state.isDrawing = false;
        if (state.currentStroke.length > 1) {
            state.allStrokes.push({
                points: [...state.currentStroke],
                color: state.penColor,
                size: state.penSize
            });
        }
        state.currentStroke = [];
    }

    function redrawCanvas() {
        drawCtx.clearRect(0, 0, els.drawCanvas.width, els.drawCanvas.height);

        // Draw helpful baseline guide
        drawCtx.strokeStyle = 'rgba(100, 150, 220, 0.4)';
        drawCtx.lineWidth = 1;
        drawCtx.beginPath();
        drawCtx.moveTo(0, 350);
        drawCtx.lineTo(500, 350);
        drawCtx.stroke();

        state.allStrokes.forEach(stroke => {
            drawStroke(drawCtx, stroke.points, stroke.color, stroke.size);
        });
    }

    function drawStroke(ctx, points, color, size) {
        if (points.length < 2) return;
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < points.length; i++) {
            const prev = points[i - 1];
            const curr = points[i];
            ctx.lineWidth = size * (0.5 + (curr.pressure || 0.5));
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(curr.x, curr.y);
            ctx.stroke();
        }
    }

    function clearCanvas() {
        state.allStrokes = [];
        state.currentStroke = [];
        redrawCanvas();
    }

    function undoStroke() {
        if (state.allStrokes.length === 0) return;
        state.allStrokes.pop();
        redrawCanvas();
    }

    // ========================
    // SAVE CHARACTER VARIANT
    // ========================
    function saveCharVariant() {
        if (state.allStrokes.length === 0) {
            toast('Tulis karakter dulu sebelum save!', 'warning');
            return;
        }

        // Compute bounding box of all strokes
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        state.allStrokes.forEach(stroke => {
            stroke.points.forEach(p => {
                if (p.x < minX) minX = p.x;
                if (p.y < minY) minY = p.y;
                if (p.x > maxX) maxX = p.x;
                if (p.y > maxY) maxY = p.y;
            });
        });

        const variant = {
            strokes: state.allStrokes.map(s => ({
                points: s.points.map(p => ({ x: p.x, y: p.y, pressure: p.pressure })),
                color: s.color,
                size: s.size
            })),
            bounds: { minX, minY, maxX, maxY }
        };

        if (!state.charData[state.currentChar]) {
            state.charData[state.currentChar] = [];
        }
        state.charData[state.currentChar].push(variant);
        saveData();

        toast(`Variant "${state.currentChar}" tersimpan! (total: ${state.charData[state.currentChar].length})`, 'success');
        clearCanvas();
        renderCharGrid();
        renderVariants();
    }

    // ========================
    // VARIANTS DISPLAY
    // ========================
    function renderVariants() {
        els.variantsList.innerHTML = '';
        const variants = state.charData[state.currentChar] || [];
        els.variantCount.textContent = variants.length;

        variants.forEach((variant, idx) => {
            const thumb = document.createElement('div');
            thumb.className = 'variant-thumb';

            const miniCanvas = document.createElement('canvas');
            miniCanvas.width = 100;
            miniCanvas.height = 100;
            const ctx = miniCanvas.getContext('2d');

            // Draw the variant scaled to fit
            renderVariantToContext(ctx, variant, 100, 100, '#1a1a2e');
            thumb.appendChild(miniCanvas);

            const delBtn = document.createElement('button');
            delBtn.className = 'delete-variant';
            delBtn.textContent = '✕';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                state.charData[state.currentChar].splice(idx, 1);
                if (state.charData[state.currentChar].length === 0) {
                    delete state.charData[state.currentChar];
                }
                saveData();
                renderCharGrid();
                renderVariants();
                toast(`Variant dihapus`, 'warning');
            });
            thumb.appendChild(delBtn);
            els.variantsList.appendChild(thumb);
        });
    }

    function renderVariantToContext(ctx, variant, w, h, color) {
        const { bounds, strokes } = variant;
        const bw = bounds.maxX - bounds.minX || 1;
        const bh = bounds.maxY - bounds.minY || 1;
        const padding = 8;
        const scaleX = (w - padding * 2) / bw;
        const scaleY = (h - padding * 2) / bh;
        const scale = Math.min(scaleX, scaleY);

        const offsetX = padding + ((w - padding * 2) - bw * scale) / 2 - bounds.minX * scale;
        const offsetY = padding + ((h - padding * 2) - bh * scale) / 2 - bounds.minY * scale;

        ctx.clearRect(0, 0, w, h);
        strokes.forEach(stroke => {
            const pts = stroke.points;
            if (pts.length < 2) return;
            ctx.strokeStyle = color || stroke.color;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (let i = 1; i < pts.length; i++) {
                const prev = pts[i - 1];
                const curr = pts[i];
                ctx.lineWidth = stroke.size * scale * (0.5 + (curr.pressure || 0.5));
                ctx.beginPath();
                ctx.moveTo(prev.x * scale + offsetX, prev.y * scale + offsetY);
                ctx.quadraticCurveTo(
                    prev.x * scale + offsetX,
                    prev.y * scale + offsetY,
                    (prev.x + curr.x) / 2 * scale + offsetX,
                    (prev.y + curr.y) / 2 * scale + offsetY
                );
                ctx.stroke();
            }
        });
    }

    // ========================
    // GENERATION ENGINE
    // ========================
    const PAPER_W = 794;
    const PAPER_H = 1123;

    function generateHandwriting() {
        console.warn("[TRACE] generateHandwriting CLICKED!");
        const text = els.textInput.value;
        if (!text.trim()) {
            console.warn("[TRACE] Exit: text empty!");
            toast('Masukkan teks yang ingin digenerate!', 'warning');
            return;
        }

        const trained = Object.keys(state.charData).length;
        console.warn("[TRACE] trained chars: " + trained);
        if (trained === 0) {
            console.warn("[TRACE] Exit: trained === 0");
            toast('Belum ada karakter yang ditraining! Tulis beberapa karakter dulu.', 'error');
            return;
        }

        // Show loading overlay
        const overlay = document.createElement('div');
        overlay.className = 'generating-overlay';
        overlay.innerHTML = '<div class="generating-spinner"><div class="spinner"></div><p>Generating tulisan tangan...</p></div>';
        document.body.appendChild(overlay);

        // Use requestAnimationFrame to let overlay paint first
        requestAnimationFrame(() => {
            setTimeout(() => {
                try {
                    doGenerate(text);
                } catch (err) {
                    alert("ERROR GENERATE: " + err.message + "\nLine: " + err.stack);
                    console.error(err);
                } finally {
                    overlay.remove();
                }
            }, 50);
        });
    }

    function doGenerate(text) {
        console.warn("[TRACE] doGenerate started with text length: " + text.length);
        const fontSize = parseInt(els.genFontSize.value);
        const letterSpacing = parseInt(els.genLetterSpacing.value);
        const lineHeight = parseInt(els.genLineHeight.value);
        const wordSpacing = parseInt(els.genWordSpacing.value);
        const margin = parseInt(els.genMargin.value);
        const inkWeight = parseFloat(els.genInkWeight.value) / 10;
        const inkColor = els.genInkColor.value;
        const showLines = els.genShowLines.checked;
        const naturalVar = els.genNaturalVariation.checked;
        console.warn("[TRACE] Read settings: fontsize=" + fontSize + ", margin=" + margin);

        // Calculate available area
        const contentWidth = PAPER_W - margin * 2;
        const contentHeight = PAPER_H - margin * 2;
        const linesPerPage = Math.floor(contentHeight / lineHeight);
        console.warn("[TRACE] Calculated area: " + linesPerPage + " lines/page");

        // Dynamically define scale based on the user's tallest character.
        // This ensures tiny symbols (like '.') stay tiny while keeping large letters visible.
        let maxTrainedHeight = 50;
        Object.values(state.charData).forEach(variants => {
            variants.forEach(v => {
                const h = (v.bounds.maxY - v.bounds.minY) || 1;
                if (h > maxTrainedHeight) maxTrainedHeight = h;
            });
        });

        // Assume their tallest character (maxTrainedHeight) corresponds to ~1.3x font size
        const globalBaseScale = (fontSize * 1.3) / maxTrainedHeight;
        console.warn("[TRACE] Max height: " + maxTrainedHeight + ", baseScale: " + globalBaseScale);

        // Break text into render items (characters with positions) 
        // spanning multiple pages
        const pages = [];
        let currentPage = { chars: [] };
        let cursorX = margin;
        // cursorY is the baseline where we want the text to sit
        let cursorY = margin + lineHeight;
        let currentLine = 1;

        function newPage() {
            pages.push(currentPage);
            currentPage = { chars: [] };
            cursorX = margin;
            cursorY = margin + lineHeight;
            currentLine = 1;
        }

        function newLine() {
            cursorX = margin;
            currentLine++;
            cursorY += lineHeight;
            if (currentLine > linesPerPage) {
                newPage();
            }
        }

        // Split text preserving spaces and newlines
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];

            if (ch === '\n') {
                newLine();
                continue;
            }

            if (ch === ' ') {
                cursorX += wordSpacing;
                if (cursorX > PAPER_W - margin) {
                    newLine();
                }
                continue;
            }

            // Check if character has been trained
            let variants = state.charData[ch];

            // Fallback for case-insensitivity
            if (!variants || variants.length === 0) {
                const lower = ch.toLowerCase();
                const upper = ch.toUpperCase();
                if (state.charData[lower] && state.charData[lower].length > 0) {
                    variants = state.charData[lower];
                } else if (state.charData[upper] && state.charData[upper].length > 0) {
                    variants = state.charData[upper];
                }
            }

            if (!variants || variants.length === 0) {
                // Put a red text placeholder for untrained characters
                currentPage.chars.push({
                    isTextFallback: true,
                    char: ch,
                    x: cursorX,
                    y: cursorY,
                    color: "rgba(220, 50, 50, 0.7)",
                    fontSize: fontSize
                });

                cursorX += fontSize * 0.6 + letterSpacing;
                if (cursorX > PAPER_W - margin) {
                    newLine();
                }
                continue;
            }

            // Estimate character width
            const variant = variants[Math.floor(Math.random() * variants.length)];
            const bounds = variant.bounds;

            // Use dynamically calculated global scale
            const charScale = globalBaseScale;
            const charWidth = (bounds.maxX - bounds.minX || 1) * charScale;

            // Word wrap check
            if (cursorX + charWidth > PAPER_W - margin) {
                newLine();
            }

            // Natural variation
            let offsetX = 0, offsetY = 0, rotation = 0, scaleVar = 1;
            if (naturalVar) {
                offsetX = (Math.random() - 0.5) * 3;
                offsetY = (Math.random() - 0.5) * 3;
                rotation = (Math.random() - 0.5) * 0.06;
                scaleVar = 0.95 + Math.random() * 0.1;
            }

            currentPage.chars.push({
                variant,
                x: cursorX + offsetX,
                y: cursorY + offsetY,
                scale: charScale * scaleVar,
                rotation,
                color: inkColor,
                weight: inkWeight
            });

            cursorX += charWidth * (naturalVar ? scaleVar : 1) + letterSpacing;
        }

        console.warn("[TRACE] Loop finished! Pushing last page. Chars in last page: " + currentPage.chars.length);
        // Push last page
        if (currentPage.chars.length > 0 || pages.length === 0) {
            pages.push(currentPage);
        }

        // Render all pages
        state.totalPages = pages.length;
        state.currentPage = 0;
        state.pages = pages;



        renderAllPages(pages, showLines, lineHeight, margin, inkColor);
        updatePageNav();
        toast(`${pages.length} halaman berhasil digenerate!`, 'success');
    }

    function renderAllPages(pages, showLines, lineHeight, margin, inkColor) {
        els.paperPages.innerHTML = '';

        pages.forEach((page, pageIdx) => {
            const canvas = document.createElement('canvas');
            canvas.className = 'paper-canvas';
            canvas.width = PAPER_W;
            canvas.height = PAPER_H;
            canvas.id = `paper-canvas-${pageIdx}`;
            const ctx = canvas.getContext('2d');

            // White paper background (slightly warm instead of pixel noise)
            ctx.fillStyle = '#fdfcf8';
            ctx.fillRect(0, 0, PAPER_W, PAPER_H);

            // Paper texture (subtle noise) - disabled due to GPU render drop bug
            // addPaperTexture(ctx);

            // Draw lines
            if (showLines) {
                drawPaperLines(ctx, lineHeight, margin);
            }

            // Draw margin line (red vertical line like a real notebook)
            if (showLines) {
                ctx.strokeStyle = 'rgba(220, 80, 80, 0.25)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(margin - 5, 0);
                ctx.lineTo(margin - 5, PAPER_H);
                ctx.stroke();
            }

            // Render characters
            page.chars.forEach(charItem => {
                renderCharToPage(ctx, charItem);
            });

            // Page number
            ctx.fillStyle = '#cccccc';
            ctx.font = '10px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`- ${pageIdx + 1} -`, PAPER_W / 2, PAPER_H - 15);

            els.paperPages.appendChild(canvas);
        });
    }

    function addPaperTexture(ctx) {
        // Subtle cream/off-white noise
        const imgData = ctx.getImageData(0, 0, PAPER_W, PAPER_H);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
            const noise = Math.random() * 5 - 2.5;
            data[i] = Math.min(255, Math.max(0, data[i] + noise - 2));     // R slightly warm
            data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise - 2));
            data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise - 4)); // B slightly less
        }
        ctx.putImageData(imgData, 0, 0);
    }

    function drawPaperLines(ctx, lineHeight, margin) {
        ctx.strokeStyle = 'rgba(100, 150, 220, 0.4)';  // Increased opacity for visibility
        ctx.lineWidth = 1.0;                           // Increased thickness to prevent scaling loss
        const startY = margin + lineHeight;
        for (let y = startY; y < PAPER_H - margin; y += lineHeight) {
            ctx.beginPath();
            ctx.moveTo(margin - 10, y);
            ctx.lineTo(PAPER_W - margin + 10, y);
            ctx.stroke();
        }
    }

    function renderCharToPage(ctx, charItem) {
        if (charItem.isTextFallback) {
            ctx.save();
            ctx.fillStyle = charItem.color;
            ctx.font = `${charItem.fontSize}px Arial, sans-serif`;
            ctx.fillText(charItem.char, charItem.x, charItem.y);
            ctx.restore();
            return;
        }

        const { variant, x, y, scale, rotation, color, weight } = charItem;
        const { bounds, strokes } = variant;

        ctx.save();
        // Translate so that the character's top-left bounding box corner is at (x, y)
        // This is simple and guaranteed: minX/minY become 0 after transform
        ctx.translate(x, y);
        if (rotation) ctx.rotate(rotation);

        strokes.forEach(stroke => {
            const pts = stroke.points;
            if (pts.length < 2) return;
            ctx.strokeStyle = color;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            // Draw the entire stroke as a single continuous path for smoothness
            ctx.beginPath();
            const baseWidth = Math.max(1.5, stroke.size * scale * 5);
            ctx.lineWidth = baseWidth * (weight || 1);

            // Normalize: subtract bounds.minX / bounds.minY so character always starts at 0,0
            const firstPt = pts[0];
            ctx.moveTo((firstPt.x - bounds.minX) * scale, (firstPt.y - bounds.minY) * scale);
            for (let i = 1; i < pts.length; i++) {
                const pt = pts[i];
                ctx.lineTo((pt.x - bounds.minX) * scale, (pt.y - bounds.minY) * scale);
            }
            ctx.stroke();
        });

        ctx.restore();
    }

    // ========================
    // PAGE NAVIGATION
    // ========================
    function updatePageNav() {
        els.pageIndicator.textContent = `Halaman ${state.currentPage + 1} / ${state.totalPages}`;
        els.btnPrevPage.disabled = state.currentPage <= 0;
        els.btnNextPage.disabled = state.currentPage >= state.totalPages - 1;
    }

    function prevPage() {
        if (state.currentPage > 0) {
            state.currentPage--;
            scrollToPage(state.currentPage);
            updatePageNav();
        }
    }

    function nextPage() {
        if (state.currentPage < state.totalPages - 1) {
            state.currentPage++;
            scrollToPage(state.currentPage);
            updatePageNav();
        }
    }

    function scrollToPage(idx) {
        const canvas = document.getElementById(`paper-canvas-${idx}`);
        if (canvas) {
            canvas.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    // ========================
    // DOWNLOAD
    // ========================
    function downloadAllPages() {
        const canvases = els.paperPages.querySelectorAll('.paper-canvas');
        if (canvases.length === 0) {
            toast('Generate tulisan dulu sebelum download!', 'warning');
            return;
        }

        canvases.forEach((canvas, idx) => {
            const link = document.createElement('a');
            link.download = `handwriting_page_${idx + 1}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        });

        toast(`${canvases.length} gambar berhasil didownload!`, 'success');
    }

    function downloadPdf() {
        const canvases = els.paperPages.querySelectorAll('.paper-canvas');
        if (canvases.length === 0) {
            toast('Generate tulisan dulu sebelum buat PDF!', 'warning');
            return;
        }

        toast('Menyiapkan file PDF...', 'success');

        // Use jsPDF from global window object
        const { jsPDF } = window.jspdf;
        // Create A4 PDF in mm
        const pdf = new jsPDF({
            orientation: 'p',
            unit: 'mm',
            format: 'a4'
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        canvases.forEach((canvas, idx) => {
            if (idx > 0) pdf.addPage();

            // Convert high res canvas to JPEG for PDF to save size
            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
        });

        pdf.save('HandwriteGen_Document.pdf');
        toast('PDF berhasil didownload!', 'success');
    }

    // ========================
    // CLEAR ALL DATA
    // ========================
    function clearAllData() {
        if (!confirm('Yakin ingin menghapus semua data karakter? Tindakan ini tidak bisa di-undo!')) return;
        state.charData = {};
        localStorage.removeItem(STORAGE_KEY);
        clearCanvas();
        renderCharGrid();
        renderVariants();
        toast('Semua data berhasil dihapus', 'warning');
    }

    // ========================
    // SETTINGS DISPLAY UPDATE
    // ========================
    function setupSettingsListeners() {
        // Training pen
        els.penSize.addEventListener('input', () => {
            state.penSize = parseInt(els.penSize.value);
            els.penSizeDisplay.textContent = state.penSize + 'px';
        });
        els.penColor.addEventListener('input', () => {
            state.penColor = els.penColor.value;
        });

        const settingsMap = [
            [els.genFontSize, els.genFontSizeDisplay, 'px'],
            [els.genLetterSpacing, els.genLetterSpacingDisplay, 'px'],
            [els.genLineHeight, els.genLineHeightDisplay, 'px'],
            [els.genWordSpacing, els.genWordSpacingDisplay, 'px'],
            [els.genMargin, els.genMarginDisplay, 'px'],
        ];
        settingsMap.forEach(([input, display, unit]) => {
            input.addEventListener('input', () => {
                display.textContent = input.value + unit;
            });
        });

        els.genInkWeight.addEventListener('input', () => {
            els.genInkWeightDisplay.textContent = (els.genInkWeight.value / 10).toFixed(1) + 'x';
        });
    }

    // ========================
    // STORAGE ACTIONS
    // ========================
    function exportData() {
        toast("Fitur Export Storage belum diimplementasikan di versi ini.", "warning");
    }

    function triggerImport() {
        els.btnImportData.click();
    }

    function handleImport() {
        toast("Fitur Import Storage belum diimplementasikan di versi ini.", "warning");
    }

    function clearAllData() {
        if (confirm("Apakah Anda yakin ingin menghapus SEMUA data karakter?")) {
            localStorage.removeItem(STORAGE_KEY);
            state.charData = {};
            updateTrainedCount();
            renderCharGrid();
            renderVariants();
            toast("Semua data berhasil dihapus.", "success");
        }
    }

    // ========================
    // EVENT BINDING
    // ========================
    function bindEvents() {
        // Navigation
        els.navTrain.addEventListener('click', () => switchMode('train'));
        els.navGenerate.addEventListener('click', () => switchMode('generate'));

        // Char filters
        $$('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                $$('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.currentFilter = btn.dataset.filter;
                // Select first char in new filter
                state.currentChar = CHAR_SETS[state.currentFilter][0];
                els.currentCharDisplay.textContent = state.currentChar;
                renderCharGrid();
                renderVariants();
                clearCanvas();
            });
        });

        // Canvas actions
        els.btnUndo.addEventListener('click', undoStroke);
        els.btnClearCanvas.addEventListener('click', clearCanvas);
        els.btnSaveChar.addEventListener('click', saveCharVariant);
        els.btnExportData.addEventListener('click', exportData);
        els.btnTriggerImport.addEventListener('click', triggerImport);
        els.btnImportData.addEventListener('change', handleImport);
        els.btnClearAll.addEventListener('click', clearAllData);

        // Generate actions
        els.btnGenerate.addEventListener('click', generateHandwriting);
        if (els.btnDownloadPdf) els.btnDownloadPdf.addEventListener('click', downloadPdf);
        els.btnDownloadAll.addEventListener('click', downloadAllPages);
        els.btnPrevPage.addEventListener('click', prevPage);
        els.btnNextPage.addEventListener('click', nextPage);

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (state.currentMode !== 'train') return;
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            if (e.ctrlKey && e.key === 'z') {
                e.preventDefault();
                undoStroke();
            }
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                saveCharVariant();
            }
            if (e.key === 'Delete') {
                clearCanvas();
            }
        });

        setupSettingsListeners();
    }

    // ========================
    // INIT
    // ========================
    async function init() {
        initDom();
        await loadData();  // async: may fetch from HandwriteGen_Profile.json
        initCanvas();
        renderCharGrid();
        renderVariants();
        bindEvents();
        updatePageNav();
        console.log('HandwriteGen initialized ✍️');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => init());
    } else {
        init();
    }

})();
