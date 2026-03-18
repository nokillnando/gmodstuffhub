const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const contentDir = path.join(__dirname, 'content');
const outputFile = path.join(__dirname, 'data.js');

let items = [];
let categoriesSet = new Map(); // Store unique categories and their config
let usedIds = new Set(); // Track unique IDs across all files

console.log("Starting portfolio build process...");

if (!fs.existsSync(contentDir)) {
    console.log("Creating /content directory...");
    fs.mkdirSync(contentDir);
}

// Recursively find all .md files in the content directory
function findMarkdownFiles(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        
        if (stat && stat.isDirectory()) { 
            // Exclude the 'media' folders themselves from being crawled for .md
            if (!file.endsWith('media')) {
                results = results.concat(findMarkdownFiles(file));
            }
        } else if (file.endsWith('.md')) {
            results.push(file);
        }
    });
    return results;
}

const mdFiles = findMarkdownFiles(contentDir);
console.log(`Found ${mdFiles.length} markdown items.`);

// Hash function to consistently convert any category string into a specific glassmorphism color theme
function getCategoryTheme(categoryName, config = null) {
    const defaultThemes = {
        'starfall': { color: '#00f3ff', name: 'Starfall' },
        'e2': { color: '#bc13fe', name: 'Expression 2' },
        'dupes': { color: '#39ff14', name: 'Dupes' }
    };
    
    // 1. Priority: Manual config file (category.json)
    if (config) {
        return {
            color: config.color || (defaultThemes[categoryName]?.color || '#00f3ff'),
            name: config.name || (defaultThemes[categoryName]?.name || categoryName.charAt(0).toUpperCase() + categoryName.slice(1))
        };
    }

    // 2. Fallback: Default Hardcoded Themes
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

// Helper to automatically detect media files in the 'media/' folder next to an item.md
function getAutoMedia(itemFilePath) {
    const itemDir = path.dirname(itemFilePath);
    const mediaDir = path.join(itemDir, 'media');
    let primary = '';
    let gallery = [];
    
    // Valid media extensions
    const validExts = ['.png', '.jpg', '.jpeg', '.gif', '.mp4', '.webm', '.webp'];
    
    // We search both the item root and the /media/ subfolder
    let searchPaths = [itemDir];
    if (fs.existsSync(mediaDir)) searchPaths.push(mediaDir);

    let allMediaEntries = [];

    searchPaths.forEach(dir => {
        try {
            const files = fs.readdirSync(dir);
            files.forEach(f => {
                // Ignore the item.md itself and other non-media files
                if (f.toLowerCase() === 'item.md') return;
                
                if (validExts.includes(path.extname(f).toLowerCase())) {
                    const fullPath = path.join(dir, f);
                    const relPath = path.relative(__dirname, fullPath).replace(/\\/g, '/');
                    allMediaEntries.push({ name: f, rel: relPath });
                }
            });
        } catch (e) {
            console.error("Error reading media dir:", dir, e);
        }
    });

    if (allMediaEntries.length > 0) {
        // Priority: thumb.* > main.* > any
        let mainEntry = allMediaEntries.find(e => e.name.toLowerCase().startsWith('thumb.'));
        if (!mainEntry) mainEntry = allMediaEntries.find(e => e.name.toLowerCase().startsWith('main.'));
        if (!mainEntry) mainEntry = allMediaEntries[0];

        primary = mainEntry.rel;
        gallery = allMediaEntries.map(e => e.rel);
    }

    return { primary, gallery };
}

mdFiles.forEach(file => {
    try {
        const fileContent = fs.readFileSync(file, 'utf8');
        // parsed.data contains YAML frontmatter. parsed.content contains the Markdown body.
        const parsed = matter(fileContent);
        
        // 1. EXTRACT CATEGORY FROM FOLDER NAME
        const relativePath = path.relative(contentDir, file);
        const folderParts = relativePath.split(path.sep);
        
        // The first folder inside content/ is the category (e.g. content/weapons/gun/item.md -> 'weapons')
        let folderCategory = folderParts.length > 1 ? folderParts[0].toLowerCase() : 'uncategorized';

        // 2. CHECK FOR FOLDER-LEVEL category.json
        let categoryConfig = null;
        const categoryPath = path.join(contentDir, folderCategory);
        const configFilePath = path.join(categoryPath, 'category.json');
        
        if (fs.existsSync(configFilePath)) {
            try {
                categoryConfig = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
            } catch (e) {
                console.warn(`Could not parse category.json for ${folderCategory}:`, e.message);
            }
        }

        if (!parsed.data.id) {
            // Generate ID from immediate parent folder name if not provided
            parsed.data.id = path.basename(path.dirname(file)).toLowerCase().replace(/[^a-z0-9]/g, '-');
        }

        // Apply dynamic theme (passing config for override)
        const theme = getCategoryTheme(folderCategory, categoryConfig);

        // Save unique category internally for exporting
        if (!categoriesSet.has(folderCategory)) {
            categoriesSet.set(folderCategory, {
                id: folderCategory,
                name: theme.name,
                color: theme.color
            });
        }

        const autoMedia = getAutoMedia(file);

        const item = {
            id: parsed.data.id,
            title: parsed.data.title || 'Untitled item',
            category: folderCategory, // Override YAML category with implicit Folder category entirely!
            version: parsed.data.version || '1.0',
            badgeText: parsed.data.badgeText || theme.name,
            color: theme.color,
            shortDesc: parsed.data.shortDesc || '',
            // Prefer explicitly defined URLs, fallback to auto-detected local media
            primary_media: parsed.data.primary_media || autoMedia.primary,
            gallery: (parsed.data.gallery && parsed.data.gallery.length > 0) ? parsed.data.gallery : autoMedia.gallery,
            download_link: parsed.data.download_link || '',
            workshop_link: parsed.data.workshop_link || '',
            links: parsed.data.links || [],
            markdownBody: parsed.content // The long description body
        };

        const id = item.id;
        if (id) {
            if (usedIds.has(id)) {
                console.warn(`[WARNING] Duplicate ID detected: "${id}" in file ${file}. This will cause navigation issues!`);
            }
            usedIds.add(id);
        }

        items.push(item);
        console.log(`Successfully parsed: ${item.title}`);
    } catch (e) {
        console.error(`Error parsing file: ${file}`, e);
    }
});

// Write to data.js exactly as the site expects
const uniqueCategoriesArray = Array.from(categoriesSet.values());

const outputContent = `// auto-generated by build.js on ${new Date().toLocaleString()}
const portfolioCategories = ${JSON.stringify(uniqueCategoriesArray, null, 4)};
const portfolioData = ${JSON.stringify(items, null, 4)};`;

fs.writeFileSync(outputFile, outputContent);
console.log(`Build complete! Wrote ${items.length} items and ${uniqueCategoriesArray.length} categories to data.js.`);
