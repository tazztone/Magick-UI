# Magick UI

**Magick UI** is a modern, responsive Graphical User Interface (GUI) and Command Generator for [ImageMagick](https://imagemagick.org/), built with React and Tailwind CSS.

It bridges the gap between complex command-line operations and visual feedback, allowing users to easily manipulate images—specifically for splitting (tiling) and resizing—either directly in the browser or by generating optimized shell commands.

![Status](https://img.shields.io/badge/Status-Active-emerald)
![License](https://img.shields.io/badge/License-MIT-blue)

## 🚀 Key Features

### 🛠️ Core Tools
- **Grid Splitter**: visual tool to slice images into a grid (e.g., 5x5). Perfect for creating tile maps, Instagram grids, or dataset segmentation.
    - *Visual Overlay*: See exactly where lines will be cut.
    - *Custom Dimensions*: Adjustable rows and columns (1-20).
    - *Naming Convention*: Automatically keeps order `filename_tile_0.png`.
- **Resizer**: Quick and easy percentage-based scaling.
    - *Real-time Preview*: See target dimensions before processing.

### ⚡ Workflow Enhancements
- **Dual Mode Operation**:
    1.  **Browser Processing**: Process images instantly in-browser using Canvas and download them as a ZIP archive (powered by JSZip).
    2.  **Command Generation**: Automatically generates ready-to-use `magick` shell scripts for your terminal.
- **Batch Processing**: Drag and drop multiple files to process them all at once.
- **Format Conversion**: Output to PNG, JPEG, or WebP.
- **Interactive Console**: Built-in terminal showing logs and generated commands.

## 📦 Tech Stack
- **Frontend**: React (Hooks, Functional Components)
- **Styling**: Tailwind CSS (Dark Mode, Slate/Purple Theme)
- **Icons**: Lucide React
- **Logic**: JSZip (for archiving), HTML5 Canvas (for processing)

## 🔧 Usage

1. **Load Images**: Drag & drop files onto the upload zone or click to select variables.
2. **Select Tool**: Choose between **Grid Split** or **Resize** in the sidebar.
3. **Configure**:
    - Adjust rows/columns for the grid.
    - Adjust scale percentage for resizing.
    - Select output format (PNG/JPG/WEBP).
4. **Execute**:
    - **Download**: Click "Download Files" to process locally and get a ZIP.
    - **Command**: Copy the code from the bottom terminal to run in your local shell (requires ImageMagick installed).

## 🖥️ Installation & Setup

This is a single-file React component structure aimed at portability.

### Prerequisites
- Node.js & npm (for development)
- [ImageMagick](https://imagemagick.org/script/download.php) (optional, if you want to run generated CLI commands)

### Running Locally
1. Clone the repository.
2. Install dependencies:
```bash
npm install
```
3. Run the development server:
```bash
npm run dev
```

### Production Build & Preview
To test the production build locally:
1. Build the project:
```bash
npm run build
```
2. Preview the build:
```bash
npm run preview
```

> **Note**: JSZip is currently loaded via CDN for simplicity in this version.

## 📝 Generated Commands
The application intelligently switches between single-file commands and loop-based batch scripts based on your input.

**Example (Single Grid Split):**
```bash
magick "image.png" -crop 5x5@ +repage "image_tile_%d.png"
```

**Example (Batch Resize):**
```bash
# Batch Process (N files)
mkdir processed
for file in *.jpg; do
  magick "$file" -resize 50% "processed/..."
done
```

## 📄 License
This project is open-source and available under the standard MIT License.