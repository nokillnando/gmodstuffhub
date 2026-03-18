document.addEventListener('DOMContentLoaded', () => {
    // ---- DOM Elements ----
    const inTitle = document.getElementById('input-title');
    const inCategory = document.getElementById('input-category');
    const inVersion = document.getElementById('input-version');
    const inPrimaryMedia = document.getElementById('input-primary-media');
    const inGallery = document.getElementById('input-gallery');
    const inLinks = document.getElementById('input-links');
    const inShortDesc = document.getElementById('input-short-desc');
    const inId = document.getElementById('input-id');
    const inDesc = document.getElementById('input-desc-body');
    const inColor = document.getElementById('input-color');
    
    let manualId = false;
    let lastFileHandle = null;
    
    // Preview Elements
    const pTitle = document.getElementById('preview-title');
    const pTagline = document.getElementById('preview-tagline');
    const pBadge = document.getElementById('preview-badge');
    const pVersion = document.getElementById('preview-version');
    const pMedia = document.getElementById('preview-media');
    const pDescTxt = document.getElementById('preview-desc');
    const pActions = document.getElementById('preview-actions');

    // Action Buttons
    const btnNew = document.getElementById('btn-new');
    const btnLoad = document.getElementById('btn-load');
    const fileInput = document.getElementById('file-input');
    const btnExport = document.getElementById('btn-export');
    const btnPreviewMedia = document.getElementById('btn-preview-media');
    const mediaInput = document.getElementById('media-input');
    
    // State to hold local blob URLs for previewing un-saved media
    let localMediaUrls = [];
    let currentMainMedia = null;

    function renderMediaHTML(mediaItem) {
        if (!mediaItem) return '';
        
        const isObj = typeof mediaItem === 'object';
        const url = isObj ? mediaItem.url : mediaItem;
        const type = isObj ? mediaItem.type : null;
        
        if (url.includes('youtube.com') || url.includes('youtu.be')) {
            let videoId = '';
            if (url.includes('youtu.be/')) videoId = url.split('youtu.be/')[1].split(/[?#]/)[0];
            else if (url.includes('v=')) videoId = url.split('v=')[1].split('&')[0];
            if (!videoId) return '';
            return `<iframe width="100%" height="100%" src="https://www.youtube.com/embed/${videoId}?rel=0" frameborder="0" allowfullscreen></iframe>`;
        } else if (type === 'video' || url.toLowerCase().endsWith('.mp4') || url.toLowerCase().endsWith('.webm')) {
            return `<video src="${url}" controls style="width:100%; height:100%; object-fit: cover;"></video>`;
        } else {
            return `<img src="${url}" style="width:100%; height:100%; object-fit: cover; opacity: 0.8;">`;
        }
    }

    // ---- Parsing Logic (Browser-Side Frontmatter parsing) ----
    function parseContent(rawText) {
        const result = { data: {}, content: '' };
        const match = rawText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
        
        if (match) {
            result.content = rawText.slice(match[0].length);
            try {
                // Use jsyaml for robust parsing of arrays and objects
                result.data = jsyaml.load(match[1]) || {};
            } catch (e) {
                console.error("YAML Parse Error:", e);
                // Fallback to empty data but keep content
                result.data = {};
            }
        } else {
            result.content = rawText;
        }
        return result;
    }

    function populateInputs(parsed) {
        inTitle.value = parsed.data.title || '';
        inId.value = parsed.data.id || '';
        manualId = !!parsed.data.id;
        inShortDesc.value = parsed.data.shortDesc || '';
        inCategory.value = parsed.data.category || 'starfall';
        inVersion.value = parsed.data.version || '1.0.0';
        inPrimaryMedia.value = parsed.data.primary_media || '';
        
        if (parsed.data.color) inColor.value = parsed.data.color;

        // Populate Gallery
        if (parsed.data.gallery) {
            if (Array.isArray(parsed.data.gallery)) inGallery.value = parsed.data.gallery.join('\n');
            else inGallery.value = parsed.data.gallery;
        } else {
            inGallery.value = '';
        }

        // Populate Links (Robust handling for strings, objects, and legacy fields)
        let linksTextArr = [];
        
        // 1. Try new links array
        if (parsed.data.links && Array.isArray(parsed.data.links)) {
            parsed.data.links.forEach(l => {
                if (typeof l === 'object' && l !== null) {
                    linksTextArr.push(`${l.label || 'Download'} | ${l.url || ''}`);
                } else if (typeof l === 'string') {
                    // Check if it's already in "Label | URL" format or just a URL
                    if (l.includes('|')) linksTextArr.push(l);
                    else linksTextArr.push(`Download | ${l}`);
                }
            });
        }
        
        // 2. Fallback/Augment with legacy fields if linksTextArr is still empty or to be safe
        if (parsed.data.download_link && !linksTextArr.some(l => l.includes(parsed.data.download_link))) {
            linksTextArr.push(`Download | ${parsed.data.download_link}`);
        }
        if (parsed.data.workshop_link && !linksTextArr.some(l => l.includes(parsed.data.workshop_link))) {
            linksTextArr.push(`Steam Workshop | ${parsed.data.workshop_link}`);
        }

        inLinks.value = linksTextArr.join('\n').trim();
        
        inDesc.value = (parsed.content || '').trim();
    }

    function getCategoryTheme(categoryName) {
        if (!categoryName) categoryName = 'uncategorized';
        categoryName = categoryName.toLowerCase().trim();
        
        // 1. Check portfolioCategories from data.js (Source of Truth)
        if (typeof portfolioCategories !== 'undefined') {
            const existingCat = portfolioCategories.find(c => c.id === categoryName);
            if (existingCat) {
                return { color: existingCat.color, name: existingCat.name };
            }
        }

        // 2. Fallback to hardcoded defaults
        const defaultThemes = {
            'starfall': { color: '#00f3ff', name: 'Starfall' },
            'e2': { color: '#bc13fe', name: 'Expression 2' },
            'dupes': { color: '#39ff14', name: 'Dupes' }
        };
        
        if (defaultThemes[categoryName]) return defaultThemes[categoryName];

        // 3. Last Resort: Auto-hashing for unknown folders
        let hash = 0;
        for (let i = 0; i < categoryName.length; i++) {
            hash = categoryName.charCodeAt(i) + ((hash << 5) - hash);
        }
        
        const colors = ['#00f3ff', '#bc13fe', '#39ff14', '#ff1493', '#ff8c00'];
        const colorIdx = Math.abs(hash) % colors.length;
        const formatName = categoryName.charAt(0).toUpperCase() + categoryName.slice(1).replace(/-/g, ' ');

        return {
            color: colors[colorIdx],
            name: formatName
        };
    }

    function getFormData() {
        const id = inId.value.trim() || inTitle.value.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'new-item';
        const categoryInput = inCategory.value || 'uncategorized';
        const theme = getCategoryTheme(categoryInput);
        const colorValue = inColor.value;

        const data = {
            id: id,
            title: inTitle.value,
            shortDesc: inShortDesc.value.trim(),
            category: categoryInput.toLowerCase().trim(),
            version: inVersion.value,
            color: colorValue,
            badgeText: theme.name,
            primary_media: inPrimaryMedia.value,
            gallery: inGallery.value.split('\n').map(s => s.trim()).filter(s => s),
            links: inLinks.value.split('\n').map(l => {
                const parts = l.split('|');
                if (parts.length >= 2) {
                    const label = parts[0].trim();
                    const url = parts.slice(1).join('|').trim();
                    const type = label.toLowerCase().includes('workshop') ? 'secondary' : 'primary';
                    return { label, url, type };
                } else if (l.trim().startsWith('http')) {
                    // Raw URL fallback
                    return { label: 'Download', url: l.trim(), type: 'primary' };
                }
                return null;
            }).filter(l => l)
        };

        // Populate legacy fields for backward compatibility in the YAML
        if (data.links.length > 0) {
            const firstPrimary = data.links.find(l => l.type === 'primary');
            const firstSecondary = data.links.find(l => l.type === 'secondary');
            data.download_link = firstPrimary ? firstPrimary.url : '';
            data.workshop_link = firstSecondary ? firstSecondary.url : '';
        } else {
            data.download_link = '';
            data.workshop_link = '';
        }
        
        return { data, content: inDesc.value };
    }

    function generateMarkdown() {
        const { data, content } = getFormData();
        let md = `---\n`;
        md += `id: ${data.id}\n`;
        if (data.title) md += `title: "${data.title}"\n`;
        if (data.shortDesc) md += `shortDesc: "${data.shortDesc}"\n`;
        if (data.category) md += `category: ${data.category}\n`;
        if (data.version) md += `version: ${data.version}\n`;
        md += `badgeText: "${data.badgeText}"\n`;
        if (data.color) md += `color: "${data.color}"\n`;
        if (data.primary_media) md += `primary_media: ${data.primary_media}\n`;
        
        if (data.gallery && data.gallery.length > 0) {
            md += `gallery:\n`;
            data.gallery.forEach(g => {
                md += `  - ${g}\n`;
            });
        }
        
        if (data.download_link) md += `download_link: "${data.download_link}"\n`;
        if (data.workshop_link) md += `workshop_link: "${data.workshop_link}"\n`;

        if (data.links && data.links.length > 0) {
            md += `links:\n`;
            data.links.forEach(l => {
                md += `  - label: "${l.label}"\n`;
                md += `    url: "${l.url}"\n`;
                md += `    type: ${l.type}\n`;
            });
        }
        md += `---\n\n`;
        md += content;
        return md;
    }

    // ---- Update Live Preview ----
    function updatePreview() {
        const { data, content: body } = getFormData();

        // Populate Text
        pTitle.textContent = data.title || "Untitled";
        pTagline.textContent = data.shortDesc || "";
        pTagline.style.setProperty('--cat-color', data.color);
        pVersion.textContent = data.version || "N/A";
        
        // Badge logic
        pBadge.textContent = data.badgeText;
        pBadge.className = 'badge-custom';
        pBadge.style.setProperty('--cat-color', data.color);
        
        let allGallery = [];
        if (data.gallery && Array.isArray(data.gallery)) {
            allGallery = [...data.gallery];
        } else if (data.gallery) {
            allGallery = [data.gallery];
        }
        
        if (localMediaUrls.length > 0) {
            allGallery = allGallery.concat(localMediaUrls);
        }
        
        // Ensure primary_media is in the gallery if it exists
        if (data.primary_media && !allGallery.find(item => (typeof item === 'object' ? item.url : item) === data.primary_media)) {
            allGallery.unshift(data.primary_media);
        }

        let mainItem = currentMainMedia || data.primary_media || allGallery[0] || '';
        
        pMedia.style.setProperty('--cat-color', data.color);
        pMedia.className = `modal-media`;
        
        let bgImage = '';
        const mainUrl = typeof mainItem === 'object' ? mainItem.url : mainItem;
        const mainType = typeof mainItem === 'object' ? mainItem.type : null;

        if (mainUrl.includes('youtube.com') || mainUrl.includes('youtu.be')) {
            let videoId = '';
            if (mainUrl.includes('youtu.be/')) videoId = mainUrl.split('youtu.be/')[1].split(/[?#]/)[0];
            else if (mainUrl.includes('v=')) videoId = mainUrl.split('v=')[1].split('&')[0];
            if (videoId) bgImage = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
        } else if (mainType !== 'video' && !mainUrl.toLowerCase().endsWith('.mp4') && !mainUrl.toLowerCase().endsWith('.webm')) {
            bgImage = mainUrl;
        }

        pMedia.innerHTML = `
            <div class="modal-media-bg" style="background-image: url('${bgImage}')"></div>
            ${renderMediaHTML(mainItem)}
        `;

        const pGallery = document.getElementById('preview-gallery');
        if (allGallery.length > 1) {
            pGallery.style.display = 'flex';
            pGallery.innerHTML = '';
            
            allGallery.forEach((item) => {
                const url = typeof item === 'object' ? item.url : item;
                const type = typeof item === 'object' ? item.type : null;
                const isMainUrl = typeof mainItem === 'object' ? mainItem.url : mainItem;
                
                const isActive = (url === isMainUrl) ? 'active' : '';
                const itemDiv = document.createElement('div');
                itemDiv.className = `modal-gallery-item ${isActive}`;
                
                if (url.includes('youtube.com') || url.includes('youtu.be')) {
                    itemDiv.innerHTML = `<div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; background:#222;"><i class="fab fa-youtube" style="color:#ff0000; font-size:24px;"></i></div>`;
                } else if (type === 'video' || url.toLowerCase().endsWith('.mp4') || url.toLowerCase().endsWith('.webm')) {
                    itemDiv.innerHTML = `<video src="${url}#t=0.1" preload="metadata"></video><i class="fas fa-play"></i>`;
                } else {
                    itemDiv.innerHTML = `<img src="${url}">`;
                }
                
                itemDiv.addEventListener('click', () => {
                   currentMainMedia = item;
                   updatePreview(); 
                });
                
                pGallery.appendChild(itemDiv);
            });
        } else {
            pGallery.style.display = 'none';
            pGallery.innerHTML = '';
        }

        // Parse Markdown body
        pDescTxt.innerHTML = marked.parse(body);

        // Actions
        pActions.innerHTML = '';
        if (data.links && data.links.length > 0) {
            data.links.forEach(link => {
                pActions.innerHTML += `<a href="${link.url}" target="_blank" class="btn ${link.type === 'secondary' ? 'btn-secondary' : 'btn-primary'}" style="width: 100%; justify-content: center; margin-bottom: 10px;">
                    <i class="fas ${link.type === 'secondary' ? 'fa-external-link-alt' : 'fa-download'}"></i> ${link.label}
                </a>`;
            });
        }
    }

    // Auto-slugify ID based on title
    inTitle.addEventListener('input', () => {
        if (!manualId) {
            inId.value = inTitle.value.toLowerCase().replace(/[^a-z0-9]/g, '-');
        }
    });

    inId.addEventListener('input', () => {
        manualId = true;
    });

    // Attach listener
    const newCatBadge = document.getElementById('new-cat-badge');
    [inTitle, inId, inShortDesc, inCategory, inColor, inVersion, inPrimaryMedia, inGallery, inLinks, inDesc].forEach(el => {
        el.addEventListener('input', () => {
             // Reset current media on text change so it defaults naturally if needed
            if (el === inPrimaryMedia || el === inGallery) {
                currentMainMedia = null;
            }
            
            // Intelligence for Category field
            if (el === inCategory) {
                const catVal = inCategory.value.toLowerCase().trim();
                const theme = getCategoryTheme(catVal);
                
                // Show/Hide "NEW" badge
                let exists = false;
                if (typeof portfolioCategories !== 'undefined') {
                    exists = portfolioCategories.some(c => c.id === catVal);
                }
                if (newCatBadge) newCatBadge.style.display = (catVal && !exists) ? 'inline-block' : 'none';
                
                // Auto-sync color picker if it's an existing category
                if (theme) inColor.value = theme.color;
            }

            updatePreview();
        });
    });
    
    // Initial Render
    updatePreview();


    // ---- File Loading & New File ----
    btnNew.addEventListener('click', () => {
        if(confirm("Are you sure? Unsaved changes will be lost.")) {
            inTitle.value = 'New Item';
            inCategory.value = 'starfall';
            inVersion.value = '1.0.0';
            inPrimaryMedia.value = '';
            inGallery.value = '';
            inDownload.value = '';
            inDesc.value = 'Write your description here...';
            
            localMediaUrls.forEach(item => URL.revokeObjectURL(item.url));
            localMediaUrls = [];
            currentMainMedia = null;
            updatePreview();
        }
    });

    btnLoad.addEventListener('click', async () => {
        // Try to use File System Access API for better experience
        if ('showOpenFilePicker' in window) {
            try {
                const [handle] = await window.showOpenFilePicker({
                    types: [{
                        description: 'Markdown Files',
                        accept: { 'text/markdown': ['.md'] },
                    }],
                    multiple: false
                });
                
                lastFileHandle = handle;
                const file = await handle.getFile();
                const text = await file.text();
                const parsed = parseContent(text);
                populateInputs(parsed);
                
                localMediaUrls.forEach(item => URL.revokeObjectURL(item.url));
                localMediaUrls = [];
                currentMainMedia = null;
                updatePreview();
                return;
            } catch (err) {
                if (err.name === 'AbortError') return;
                console.warn('File System Access API failed, falling back to traditional input.', err);
            }
        }
        
        // Fallback
        fileInput.click();
    });
    
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        lastFileHandle = null; // No handle available from traditional input

        const reader = new FileReader();
        reader.onload = (e) => {
            const parsed = parseContent(e.target.result);
            populateInputs(parsed);
            
            localMediaUrls.forEach(item => URL.revokeObjectURL(item.url));
            localMediaUrls = [];
            currentMainMedia = null;
            updatePreview();
        };
        reader.readAsText(file);
        // Reset file input so same file can be loaded again if needed
        fileInput.value = '';
    });
    
    // ---- Local Media Previewing ----
    btnPreviewMedia.addEventListener('click', () => mediaInput.click());
    
    mediaInput.addEventListener('change', (e) => {
        if (e.target.files.length === 0) return;
        
        // Clean up previous blob URLs
        localMediaUrls.forEach(item => URL.revokeObjectURL(item.url));
        localMediaUrls = [];
        currentMainMedia = null;
        
        // Add new batch of files to gallery
        let bestThumb = null;
        for (let i = 0; i < e.target.files.length; i++) {
            const file = e.target.files[i];
            const url = URL.createObjectURL(file);
            const type = file.type.startsWith('video/') ? 'video' : 'image';
            
            localMediaUrls.push({ url, type, name: file.name });

            // Priority: thumb > main > anything else
            const nameLower = file.name.toLowerCase();
            if (nameLower.startsWith('thumb.')) {
                bestThumb = file.name;
            } else if (!bestThumb && nameLower.startsWith('main.')) {
                bestThumb = file.name;
            }
        }
        
        // Finalize primary media choice
        if (bestThumb) {
            inPrimaryMedia.value = bestThumb;
        } else if (!inPrimaryMedia.value && localMediaUrls.length > 0) {
            inPrimaryMedia.value = localMediaUrls[0].name;
        }
        
        updatePreview();
    });

    // ---- File Exporting ----
    btnExport.addEventListener('click', async () => {
        const content = generateMarkdown();
        const { data } = getFormData();
        let filename = data.id ? `${data.id}.md` : 'item.md';

        // Try to use File System Access API for "Save As" experience
        if ('showSaveFilePicker' in window) {
            try {
                const options = {
                    id: 'creator-export',
                    suggestedName: filename,
                    types: [{
                        description: 'Markdown File',
                        accept: { 'text/markdown': ['.md'] },
                    }],
                };
                
                // If we recently loaded a file, try to start back in that same folder
                if (lastFileHandle) {
                    options.startIn = lastFileHandle;
                }

                const handle = await window.showSaveFilePicker(options);
                const writable = await handle.createWritable();
                await writable.write(content);
                await writable.close();
                
                // Update handle to the new one for future saves
                lastFileHandle = handle;
                return; // Success
            } catch (err) {
                if (err.name === 'AbortError') return;
                console.warn('File System Access API failed, falling back to blob download.', err);
            }
        }

        // Fallback: Traditional hidden link download
        const blob = new Blob([content], { type: 'text/markdown' });
        const a = document.createElement('a');
        const url = URL.createObjectURL(blob);
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }, 0);
    });

    // Populate category datalist from data.js if available
    const datalist = document.getElementById('category-list');
    if (datalist && typeof portfolioCategories !== 'undefined') {
        datalist.innerHTML = '';
        portfolioCategories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id;
            datalist.appendChild(option);
        });
    }
});
