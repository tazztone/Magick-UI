import React, { useState, useRef } from 'react';
import { Upload, Grid, Terminal, Download, Copy, Image as ImageIcon, Scissors, RefreshCw, X, Trash2, Eye, EyeOff, FileType } from 'lucide-react';
import JSZip from 'jszip';

export default function App() {
    // State for multiple images
    const [images, setImages] = useState([]);
    const [activeIndex, setActiveIndex] = useState(0);

    // Tool State
    const [activeTool, setActiveTool] = useState('grid'); // 'grid', 'resize'

    // Settings
    const [rows, setRows] = useState(5);
    const [cols, setCols] = useState(5);
    const [resizePercent, setResizePercent] = useState(100);
    const [outputFormat, setOutputFormat] = useState('png'); // 'png', 'jpeg', 'webp'
    const [showGridOverlay, setShowGridOverlay] = useState(true);

    // App State
    const [isProcessing, setIsProcessing] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [consoleOutput, setConsoleOutput] = useState([]);

    const fileInputRef = useRef(null);

    // Derived state for active image
    const activeImage = images[activeIndex] || null;

    const processFiles = async (files) => {
        if (!files || files.length === 0) return;

        const newImages = [];
        for (const file of Array.from(files)) {
            if (!file.type.startsWith('image/')) continue;

            const imagePromise = new Promise((resolve) => {
                const img = new Image();
                const src = URL.createObjectURL(file);
                img.onload = () => {
                    resolve({
                        id: Math.random().toString(36).substr(2, 9),
                        file: file,
                        name: file.name,
                        baseName: file.name.substring(0, file.name.lastIndexOf('.')) || file.name,
                        src: src,
                        width: img.width,
                        height: img.height,
                        imgElement: img
                    });
                };
                img.src = src;
            });
            newImages.push(imagePromise);
        }

        const loadedImages = await Promise.all(newImages);
        setImages(prev => [...prev, ...loadedImages]);
        addToConsole(`Loaded ${loadedImages.length} new image(s).`);
    };

    const handleFileUpload = (e) => {
        processFiles(e.target.files);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        processFiles(e.dataTransfer.files);
    };

    const removeImage = (e, index) => {
        e.stopPropagation();
        const newImages = images.filter((_, i) => i !== index);
        setImages(newImages);
        if (activeIndex >= newImages.length) {
            setActiveIndex(Math.max(0, newImages.length - 1));
        }
    };

    const addToConsole = (msg) => {
        setConsoleOutput(prev => [...prev, `> ${msg}`]);
    };

    const generateCommand = () => {
        if (images.length === 0) return 'Waiting for input...';

        const ext = outputFormat === 'jpeg' ? 'jpg' : outputFormat;

        // Single Image Command
        if (images.length === 1) {
            const img = images[0];
            let cmd = `magick "${img.name}"`;

            if (activeTool === 'resize' && resizePercent !== 100) {
                cmd += ` -resize ${resizePercent}%`;
            }

            if (activeTool === 'grid') {
                cmd += ` -crop ${cols}x${rows}@ +repage`;
                // Naming improvement: Use original filename as prefix
                cmd += ` "${img.baseName}_tile_%d.${ext}"`;
            } else {
                cmd += ` "${img.baseName}_resized.${ext}"`;
            }
            return cmd;
        }

        // Batch Command (Loop)
        let loopCmd = `# Batch Process (${images.length} files)\n`;
        loopCmd += `mkdir processed\n`;
        loopCmd += `for file in *.jpg; do\n`; // Simplified assumption for source ext
        loopCmd += `  filename=$(basename "$file")\n`;
        loopCmd += `  name="\${filename%.*}"\n`; // Get base name without extension

        if (activeTool === 'grid') {
            loopCmd += `  mkdir "processed/$name"\n`;
            // Using $name variable in the output filename
            loopCmd += `  magick "$file" -crop ${cols}x${rows}@ +repage "processed/$name/\${name}_tile_%d.${ext}"\n`;
        } else {
            loopCmd += `  magick "$file" -resize ${resizePercent}% "processed/$name/\${name}.${ext}"\n`;
        }

        loopCmd += `done`;

        return loopCmd;
    };

    const copyCommand = () => {
        const cmd = generateCommand();
        navigator.clipboard.writeText(cmd);
        addToConsole("Command copied to clipboard.");
    };

    const processImage = async () => {
        if (images.length === 0) {
            return;
        }

        setIsProcessing(true);
        addToConsole(`Starting batch processing for ${images.length} images...`);

        try {
            const zip = new JSZip();
            const mimeType = `image/${outputFormat}`;
            const ext = outputFormat === 'jpeg' ? 'jpg' : outputFormat;

            for (let i = 0; i < images.length; i++) {
                const currentImg = images[i];
                addToConsole(`Processing ${currentImg.name}...`);

                if (activeTool === 'grid') {
                    // Folder structure: If batch, create folder. If single, root.
                    const folder = images.length > 1 ? zip.folder(currentImg.baseName) : zip;

                    const tileWidth = currentImg.width / cols;
                    const tileHeight = currentImg.height / rows;
                    let count = 0;

                    for (let r = 0; r < rows; r++) {
                        for (let c = 0; c < cols; c++) {
                            const canvas = document.createElement('canvas');
                            canvas.width = tileWidth;
                            canvas.height = tileHeight;
                            const ctx = canvas.getContext('2d');

                            ctx.drawImage(
                                currentImg.imgElement,
                                c * tileWidth, r * tileHeight, tileWidth, tileHeight,
                                0, 0, tileWidth, tileHeight
                            );

                            const blob = await new Promise(resolve => canvas.toBlob(resolve, mimeType, 0.9));
                            // New Naming Scheme: originalName_tile_0.png
                            folder.file(`${currentImg.baseName}_tile_${count}.${ext}`, blob);
                            count++;
                        }
                    }
                } else if (activeTool === 'resize') {
                    const canvas = document.createElement('canvas');
                    const newW = currentImg.width * (resizePercent / 100);
                    const newH = currentImg.height * (resizePercent / 100);
                    canvas.width = newW;
                    canvas.height = newH;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(currentImg.imgElement, 0, 0, newW, newH);

                    const blob = await new Promise(resolve => canvas.toBlob(resolve, mimeType, 0.9));
                    zip.file(`${currentImg.baseName}_resized.${ext}`, blob);
                }
            }

            addToConsole("Archiving...");
            const content = await zip.generateAsync({ type: "blob" });
            const zipName = images.length > 1 ? "magick_batch_job.zip" : `${images[0].baseName}_processed.zip`;
            downloadBlob(content, zipName);
            addToConsole("Download started.");

        } catch (err) {
            console.error(err);
            addToConsole("Error processing images.");
        }

        setIsProcessing(false);
    };

    const downloadBlob = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="min-h-screen bg-slate-900 text-slate-200 font-sans flex flex-col md:flex-row">

            {/* Sidebar / Toolbox */}
            <div className="w-full md:w-80 bg-slate-950 border-r border-slate-800 flex flex-col h-screen z-10 shadow-xl">
                <div className="p-6 pb-0">
                    <h1 className="text-2xl font-bold text-white flex items-center gap-2 mb-2">
                        <div className="w-8 h-8 bg-purple-600 rounded flex items-center justify-center shadow-lg shadow-purple-900/50">
                            <span className="font-serif text-xl italic text-white">M</span>
                        </div>
                        Magick UI
                    </h1>
                    <p className="text-xs text-slate-500 mb-6 font-medium">GUI & Command Generator</p>

                    {/* Upload / Drop Zone */}
                    <div
                        onClick={() => fileInputRef.current.click()}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-all group mb-4 relative overflow-hidden ${isDragging ? 'border-purple-500 bg-purple-900/20' : 'border-slate-700 hover:border-purple-500 hover:bg-slate-900'}`}
                    >
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileUpload}
                            className="hidden"
                            accept="image/*"
                            multiple
                        />
                        <div className="relative z-10">
                            <Upload className={`mx-auto w-8 h-8 mb-2 transition-colors ${isDragging ? 'text-purple-400' : 'text-slate-500 group-hover:text-purple-400'}`} />
                            <p className="text-sm font-medium text-slate-300">
                                {isDragging ? 'Drop Files Here' : 'Click or Drag Files'}
                            </p>
                            <p className="text-xs text-slate-600 mt-1">Batch supported</p>
                        </div>
                    </div>
                </div>

                {/* Scrollable Tool Area */}
                <div className="flex-1 overflow-y-auto px-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-700">

                    {/* File Queue */}
                    {images.length > 0 && (
                        <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider text-slate-500">
                                <span>Queue ({images.length})</span>
                                <button
                                    onClick={() => { setImages([]); setActiveIndex(0); }}
                                    className="text-slate-600 hover:text-red-400 transition-colors"
                                >
                                    Clear All
                                </button>
                            </div>
                            <div className="bg-slate-900 rounded-lg border border-slate-800 max-h-32 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
                                {images.map((img, idx) => (
                                    <div
                                        key={img.id}
                                        onClick={() => setActiveIndex(idx)}
                                        className={`flex items-center justify-between p-2 text-xs cursor-pointer border-b border-slate-800 last:border-0 transition-colors ${activeIndex === idx ? 'bg-purple-900/30 text-purple-200 border-l-2 border-l-purple-500' : 'hover:bg-slate-800 border-l-2 border-l-transparent'}`}
                                    >
                                        <div className="flex items-center gap-2 truncate">
                                            <ImageIcon size={12} className="shrink-0 opacity-70" />
                                            <span className="truncate max-w-[140px]">{img.name}</span>
                                        </div>
                                        <button onClick={(e) => removeImage(e, idx)} className="hover:text-red-400 p-1 rounded hover:bg-red-400/10 transition-colors">
                                            <X size={12} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Tools */}
                    <div className="space-y-3">
                        <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Operation</label>

                        <button
                            onClick={() => setActiveTool('grid')}
                            className={`w-full flex items-center gap-3 p-3 rounded-lg transition-all border ${activeTool === 'grid' ? 'bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-900/20' : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800 hover:border-slate-700'}`}
                        >
                            <Grid size={18} />
                            <div className="text-left">
                                <div className="font-medium text-sm">Grid Split</div>
                                <div className="text-[10px] opacity-75">Slice into tiles</div>
                            </div>
                        </button>

                        <button
                            onClick={() => setActiveTool('resize')}
                            className={`w-full flex items-center gap-3 p-3 rounded-lg transition-all border ${activeTool === 'resize' ? 'bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-900/20' : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800 hover:border-slate-700'}`}
                        >
                            <Scissors size={18} />
                            <div className="text-left">
                                <div className="font-medium text-sm">Resize</div>
                                <div className="text-[10px] opacity-75">Scale image</div>
                            </div>
                        </button>
                    </div>

                    {/* Tool Settings */}
                    <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 space-y-4">

                        {/* Format Selection (Global Setting) */}
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Output Format</label>
                            <div className="flex bg-slate-950 rounded p-1 border border-slate-800">
                                {['png', 'jpeg', 'webp'].map(fmt => (
                                    <button
                                        key={fmt}
                                        onClick={() => setOutputFormat(fmt)}
                                        className={`flex-1 text-xs py-1 rounded capitalize transition-colors ${outputFormat === fmt ? 'bg-slate-800 text-purple-400 font-medium' : 'text-slate-500 hover:text-slate-300'}`}
                                    >
                                        {fmt === 'jpeg' ? 'JPG' : fmt}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="h-px bg-slate-800 w-full"></div>

                        {activeTool === 'grid' && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center mb-2">
                                    <h3 className="text-sm font-semibold text-slate-300">Grid Dimensions</h3>
                                    <span className="text-xs text-purple-400 bg-purple-400/10 px-2 py-0.5 rounded border border-purple-400/20">{cols * rows} tiles</span>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-slate-950 p-2 rounded border border-slate-800">
                                        <label className="block text-[10px] text-slate-500 mb-1 uppercase tracking-wide">Columns</label>
                                        <input
                                            type="number"
                                            min="1"
                                            max="20"
                                            value={cols}
                                            onChange={(e) => setCols(Number(e.target.value))}
                                            className="w-full bg-transparent text-sm focus:outline-none focus:text-purple-400 font-mono"
                                        />
                                    </div>
                                    <div className="bg-slate-950 p-2 rounded border border-slate-800">
                                        <label className="block text-[10px] text-slate-500 mb-1 uppercase tracking-wide">Rows</label>
                                        <input
                                            type="number"
                                            min="1"
                                            max="20"
                                            value={rows}
                                            onChange={(e) => setRows(Number(e.target.value))}
                                            className="w-full bg-transparent text-sm focus:outline-none focus:text-purple-400 font-mono"
                                        />
                                    </div>
                                </div>
                                <div className="text-[10px] text-slate-500 flex items-center gap-1">
                                    <FileType size={10} />
                                    <span>Output: <code>{activeImage ? activeImage.baseName : 'filename'}_tile_%d.{outputFormat === 'jpeg' ? 'jpg' : outputFormat}</code></span>
                                </div>
                            </div>
                        )}

                        {activeTool === 'resize' && (
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <h3 className="text-sm font-semibold text-slate-300">Scale Percentage</h3>
                                    <span className="text-xs text-purple-400 font-mono">{resizePercent}%</span>
                                </div>
                                <input
                                    type="range"
                                    min="1"
                                    max="200"
                                    value={resizePercent}
                                    onChange={(e) => setResizePercent(Number(e.target.value))}
                                    className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                />
                                {activeImage && (
                                    <p className="text-[10px] text-slate-500 mt-2 font-mono">
                                        {activeImage.width}x{activeImage.height} → <span className="text-purple-400">{Math.round(activeImage.width * (resizePercent / 100))}x{Math.round(activeImage.height * (resizePercent / 100))}</span>
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div className="p-6 pt-2 bg-slate-950 border-t border-slate-900">
                    <button
                        onClick={processImage}
                        disabled={images.length === 0 || isProcessing}
                        className={`w-full py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${images.length === 0 ? 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700' : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/50 hover:shadow-emerald-900/70 hover:scale-[1.02] active:scale-[0.98]'}`}
                    >
                        {isProcessing ? <RefreshCw className="animate-spin" size={18} /> : <Download size={18} />}
                        {isProcessing ? 'Processing...' : (images.length > 1 ? `Batch Process (${images.length})` : 'Download Files')}
                    </button>
                </div>

            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col h-screen overflow-hidden">

                {/* Workspace */}
                <div className="flex-1 bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')] bg-slate-900 relative overflow-hidden flex flex-col">

                    {/* Toolbar Overlay */}
                    <div className="absolute top-4 left-4 right-4 z-20 flex justify-between items-start pointer-events-none">
                        <div className="pointer-events-auto">
                            {/* Left side toolbar placeholder if needed */}
                        </div>

                        {/* Image Toggle Controls */}
                        {activeImage && activeTool === 'grid' && (
                            <div className="pointer-events-auto bg-slate-950/80 backdrop-blur-md border border-slate-700 rounded-full p-1 flex items-center shadow-lg">
                                <button
                                    onClick={() => setShowGridOverlay(!showGridOverlay)}
                                    className={`p-2 rounded-full transition-colors ${showGridOverlay ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
                                    title="Toggle Grid Overlay"
                                >
                                    {showGridOverlay ? <Eye size={16} /> : <EyeOff size={16} />}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="flex-1 overflow-auto flex items-center justify-center p-8">
                        {!activeImage ? (
                            <div className="text-slate-600 flex flex-col items-center animate-pulse">
                                <ImageIcon size={64} className="opacity-10 mb-4" />
                                <p className="font-medium opacity-50">No image loaded</p>
                                <p className="text-xs opacity-30 mt-1">Drag files here to start</p>
                            </div>
                        ) : (
                            <div className="relative shadow-2xl shadow-black ring-1 ring-slate-800/50 transition-all duration-300">
                                <img
                                    src={activeImage.src}
                                    alt="Preview"
                                    className="max-w-full max-h-[70vh] object-contain block bg-slate-950/50" // block prevents bottom gap
                                />

                                {/* Grid Overlay */}
                                {activeTool === 'grid' && showGridOverlay && (
                                    <div className="absolute inset-0 pointer-events-none border border-purple-500/50 z-10 transition-opacity duration-300" style={{
                                        display: 'grid',
                                        gridTemplateColumns: `repeat(${cols}, 1fr)`,
                                        gridTemplateRows: `repeat(${rows}, 1fr)`
                                    }}>
                                        {Array.from({ length: cols * rows }).map((_, i) => (
                                            <div key={i} className="border border-purple-400/30 flex items-center justify-center group/tile">
                                                <div className="bg-purple-500/0 group-hover/tile:bg-purple-500/20 w-full h-full transition-colors duration-75"></div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Overlay Badge for Multipage */}
                                {images.length > 1 && (
                                    <div className="absolute top-3 right-3 bg-black/70 text-white px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm border border-white/10 shadow-lg">
                                        {activeIndex + 1} / {images.length}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Terminal / Command Output */}
                <div className="h-56 bg-slate-950 border-t border-slate-800 flex flex-col shadow-[0_-4px_20px_rgba(0,0,0,0.5)] z-20">
                    <div className="flex justify-between items-center p-3 border-b border-slate-900 bg-slate-950">
                        <div className="flex items-center gap-2 text-slate-400">
                            <Terminal size={14} className="text-purple-500" />
                            <span className="font-bold text-xs uppercase tracking-wider">Command Output {images.length > 1 ? '(Batch)' : ''}</span>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setConsoleOutput([])}
                                className="text-xs text-slate-600 hover:text-slate-400 px-2 py-1 transition-colors"
                                title="Clear Console"
                            >
                                <Trash2 size={12} />
                            </button>
                            <button
                                onClick={copyCommand}
                                className="text-xs bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 px-3 py-1 rounded flex items-center gap-2 text-slate-300 transition-all active:scale-95"
                            >
                                <Copy size={12} /> Copy
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 flex flex-col md:flex-row min-h-0">
                        {/* Command Area */}
                        <div className="flex-1 bg-black/30 p-4 overflow-auto whitespace-pre font-mono text-xs text-emerald-400 selection:bg-emerald-900/50">
                            {generateCommand()}
                        </div>

                        {/* Log Area */}
                        <div className="w-full md:w-1/3 bg-slate-900/30 border-l border-slate-900 p-2 overflow-y-auto font-mono text-[10px] text-slate-400 space-y-1">
                            {consoleOutput.length === 0 && <div className="opacity-30 italic p-2">Ready...</div>}
                            {consoleOutput.map((msg, idx) => (
                                <div key={idx} className="border-l-2 border-slate-700 pl-2 py-0.5 animate-in fade-in slide-in-from-left-1">{msg}</div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

        </div>
    );
}
