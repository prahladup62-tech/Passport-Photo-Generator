const upload = document.getElementById('upload');
const uploadLabel = document.getElementById('uploadLabel');
const fileName = document.getElementById('fileName');
const generateButton = document.getElementById('generateButton');
const cropModal = document.getElementById('cropModal');
const cropImageElement = document.getElementById('cropImage');
const canvas = document.getElementById('canvas');
const emptyPreview = document.querySelector('.empty-preview');
const previewMeta = document.getElementById('previewMeta');
const statusText = document.getElementById('statusText');
const downloadButton = document.getElementById('downloadButton');
const printButton = document.getElementById('printButton');
const enhanceButton = document.getElementById('enhanceButton');
const undoEnhanceButton = document.getElementById('undoEnhanceButton');

let cropper = null;
let sourceUrl = null;
let lastCroppedPhoto = null;
let selectedFiles = [];
let croppedPhotos = [];
let currentFileIndex = 0;
let originalSheet = null;

upload.addEventListener('change', (event) => loadFiles(event.target.files));
['dragenter', 'dragover'].forEach((eventName) => uploadLabel.addEventListener(eventName, (event) => {
	event.preventDefault();
	uploadLabel.classList.add('dragover');
}));
['dragleave', 'drop'].forEach((eventName) => uploadLabel.addEventListener(eventName, (event) => {
	event.preventDefault();
	uploadLabel.classList.remove('dragover');
}));
uploadLabel.addEventListener('drop', (event) => loadFiles(event.dataTransfer.files));
generateButton.addEventListener('click', openCrop);
document.getElementById('closeCrop').addEventListener('click', closeCrop);
document.getElementById('cropButton').addEventListener('click', cropAndGenerate);
downloadButton.addEventListener('click', downloadImage);
printButton.addEventListener('click', printImage);
undoEnhanceButton.addEventListener('click', undoEnhancement);
cropModal.addEventListener('click', (event) => { if (event.target === cropModal) closeCrop(); });
document.querySelectorAll('input[name="paperSize"], input[name="background"], select[name="copiesPerPhoto"]').forEach((input) => {
	input.addEventListener('change', () => { if (lastCroppedPhoto) drawSheet(lastCroppedPhoto); });
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && cropModal.classList.contains('open')) closeCrop(); });

function loadFiles(fileList) {
	const files = Array.from(fileList || []).filter((file) => file.type.startsWith('image/') && file.size <= 20 * 1024 * 1024);
	if (!files.length) {
		fileName.textContent = 'Please choose valid images under 20 MB each.';
		return;
	}
	if (sourceUrl) URL.revokeObjectURL(sourceUrl);
	selectedFiles = files;
	croppedPhotos = [];
	currentFileIndex = 0;
	lastCroppedPhoto = null;
	fileName.textContent = `${files.length} photo${files.length === 1 ? '' : 's'} selected · crop each one`;
	generateButton.disabled = false;
	openCrop();
}

function openCrop() {
	const file = selectedFiles[currentFileIndex];
	if (!file) return;
	if (sourceUrl) URL.revokeObjectURL(sourceUrl);
	sourceUrl = URL.createObjectURL(file);
	cropImageElement.src = sourceUrl;
	cropModal.classList.add('open');
	cropModal.setAttribute('aria-hidden', 'false');
	document.getElementById('cropTitle').textContent = `Position photo ${currentFileIndex + 1} of ${selectedFiles.length}`;
	document.body.style.overflow = 'hidden';
	cropImageElement.onload = () => {
		if (cropper) cropper.destroy();
		cropper = new Cropper(cropImageElement, { aspectRatio: 35 / 45, viewMode: 1, dragMode: 'move', autoCropArea: .82, responsive: true, background: false });
	};
}

function closeCrop() {
	cropModal.classList.remove('open');
	cropModal.setAttribute('aria-hidden', 'true');
	document.body.style.overflow = '';
	if (cropper) { cropper.destroy(); cropper = null; }
}

function cropAndGenerate() {
	if (!cropper) return;
	const croppedCanvas = cropper.getCroppedCanvas({ width: 700, height: 900, imageSmoothingQuality: 'high' });
	croppedPhotos.push(croppedCanvas);
	currentFileIndex += 1;
	if (currentFileIndex < selectedFiles.length) {
		if (cropper) { cropper.destroy(); cropper = null; }
		openCrop();
		return;
	}
	lastCroppedPhoto = croppedPhotos.slice();
	drawSheet(croppedPhotos);
	closeCrop();
}

function drawSheet(photos) {
	const sourcePhotos = Array.isArray(photos) ? photos : [photos];
	const copiesPerPhoto = Number(document.getElementById('copiesPerPhoto').value);
	const photoList = sourcePhotos.flatMap((photo) => Array.from({ length: copiesPerPhoto }, () => photo));
	const paperSize = document.querySelector('input[name="paperSize"]:checked').value;
	const background = document.querySelector('input[name="background"]:checked').value;
	const isA4 = paperSize === 'a4';
	canvas.width = isA4 ? 2480 : 1800;
	const columns = isA4 ? 2 : 3;
	const rows = Math.ceil(photoList.length / columns);
	const margin = isA4 ? 240 : 115;
	const gap = isA4 ? 105 : 95;
	const photoWidth = (canvas.width - (margin * 2) - (gap * (columns - 1))) / columns;
	const photoHeight = photoWidth * (45 / 35);
	const totalHeight = (photoHeight * rows) + (gap * (rows - 1));
	canvas.height = Math.max(isA4 ? 3508 : 1200, Math.ceil(totalHeight + (margin * 2)));
	const context = canvas.getContext('2d');
	context.fillStyle = background;
	context.fillRect(0, 0, canvas.width, canvas.height);
	const top = (canvas.height - totalHeight) / 2;
	const sideLine = '#d8ddd8';
	context.strokeStyle = sideLine;
	context.lineWidth = 2;
	photoList.forEach((photo, index) => {
		const row = Math.floor(index / columns);
		const column = index % columns;
			const x = margin + column * (photoWidth + gap);
			const y = top + row * (photoHeight + gap);
			context.drawImage(photo, x, y, photoWidth, photoHeight);
			context.strokeRect(x, y, photoWidth, photoHeight);
	});
	emptyPreview.style.display = 'none';
	canvas.style.display = 'block';
	previewMeta.textContent = `${isA4 ? 'A4' : '4 × 6 in'} · ${sourcePhotos.length} photo${sourcePhotos.length === 1 ? '' : 's'} · ${copiesPerPhoto} copies each · ${photoList.length} total`;
	statusText.textContent = 'Sheet generated successfully';
	downloadButton.disabled = false;
	printButton.disabled = false;
	enhanceButton.disabled = false;
	enhanceButton.textContent = '✦ Enhance photo';
	originalSheet = context.getImageData(0, 0, canvas.width, canvas.height);
	undoEnhanceButton.disabled = true;
}

function downloadImage() {
	if (!canvas.width) return;
	const link = document.createElement('a');
	link.download = `passport-photos-${document.querySelector('input[name="paperSize"]:checked').value}.jpg`;
	link.href = canvas.toDataURL('image/jpeg', .96);
	link.click();
}

function printImage() {
	if (!canvas.width) return;
	const printWindow = window.open('', '_blank', 'width=900,height=700');
	if (!printWindow) return;
	const image = canvas.toDataURL('image/jpeg', .96);
	printWindow.document.write(`<!doctype html><html><head><title>Passport Photo Sheet</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh;background:#eee}img{max-width:96vw;max-height:96vh;object-fit:contain}@media print{body{background:#fff}img{max-width:100%;max-height:none;width:100%}}</style></head><body><img src="${image}" alt="Passport photo sheet"><script>window.onload=function(){window.print();window.onafterprint=function(){window.close()}}<\/script></body></html>`);
	printWindow.document.close();
}

enhanceButton.addEventListener('click', () => {
	if (!canvas.width || !canvas.height) return;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	const result = context.getImageData(0, 0, canvas.width, canvas.height);
	const original = new Uint8ClampedArray(result.data);
	const width = canvas.width;

	for (let y = 1; y < canvas.height - 1; y++) {
		for (let x = 1; x < width - 1; x++) {
			const index = (y * width + x) * 4;
			for (let channel = 0; channel < 3; channel++) {
				const neighbour = (original[index - 4 + channel]
					+ original[index + 4 + channel]
					+ original[index - width * 4 + channel]
					+ original[index + width * 4 + channel]) / 4;
				const sharpened = original[index + channel]
					+ (original[index + channel] - neighbour) * 0.25;
				result.data[index + channel] = Math.max(0, Math.min(255, (sharpened - 128) * 1.08 + 128));
			}
		}
	}

	context.putImageData(result, 0, 0);
	enhanceButton.textContent = '✓ Enhanced';
	enhanceButton.disabled = true;
	undoEnhanceButton.disabled = false;
	statusText.textContent = 'Photo enhanced';
});

function undoEnhancement() {
	if (!originalSheet) return;
	canvas.getContext('2d').putImageData(originalSheet, 0, 0);
	enhanceButton.disabled = false;
	enhanceButton.textContent = '✦ Enhance photo';
	undoEnhanceButton.disabled = true;
	statusText.textContent = 'Enhancement undone';
}