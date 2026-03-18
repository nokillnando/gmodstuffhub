document.addEventListener('DOMContentLoaded', () => {
    // ---- Theme Toggle ----
    const themeToggleBtn = document.getElementById('theme-toggle');
    const htmlElement = document.documentElement;
    const themeIcon = themeToggleBtn.querySelector('i');

    const savedTheme = localStorage.getItem('gmod-portfolio-theme') || 'dark';
    htmlElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    themeToggleBtn.addEventListener('click', () => {
        const currentTheme = htmlElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        htmlElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('gmod-portfolio-theme', newTheme);
        updateThemeIcon(newTheme);
    });

    function updateThemeIcon(theme) {
        if (theme === 'dark') {
            themeIcon.classList.remove('fa-moon');
            themeIcon.classList.add('fa-sun');
        } else {
            themeIcon.classList.remove('fa-sun');
            themeIcon.classList.add('fa-moon');
        }
    }

    // ---- Render Media Function ----
    function renderMediaHTML(url) {
        if (!url) return '';
        
        if (url.includes('youtube.com') || url.includes('youtu.be')) {
            let videoId = '';
            if (url.includes('youtu.be/')) videoId = url.split('youtu.be/')[1].split(/[?#]/)[0];
            else if (url.includes('v=')) videoId = url.split('v=')[1].split('&')[0];
            
            if (!videoId) return '';
            return `<iframe width="100%" height="100%" src="https://www.youtube.com/embed/${videoId}?rel=0" frameborder="0" allowfullscreen></iframe>`;
        } else if (url.toLowerCase().endsWith('.mp4') || url.toLowerCase().endsWith('.webm')) {
            return `<video src="${url}" controls style="width:100%; height:100%; object-fit: cover;"></video>`;
        } else {
            return `<img src="${url}" style="width:100%; height:100%; object-fit: cover; opacity: 0.8;">`;
        }
    }

    // ---- Render Portfolio Data ----
    const portfolioGrid = document.getElementById('portfolio-grid');
    const featuredGrid = document.getElementById('featured-grid');

    function getCardBgUrl(item) {
        let bgUrl = '';
        if (item.primary_media) {
             bgUrl = item.primary_media;
             if (item.primary_media.includes('youtube.com') || item.primary_media.includes('youtu.be')) {
                 let videoId = '';
                 if (item.primary_media.includes('youtu.be/')) videoId = item.primary_media.split('youtu.be/')[1].split(/[?#]/)[0];
                 else if (item.primary_media.includes('v=')) videoId = item.primary_media.split('v=')[1].split('&')[0];
                 if (videoId) bgUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
             } else if (item.primary_media.toLowerCase().endsWith('.mp4') || item.primary_media.toLowerCase().endsWith('.webm')) {
                  bgUrl = ''; // Fallback to icon for raw video previews on card
             }
        }
        return bgUrl;
    }

    function renderPortfolioItems() {
        if (typeof portfolioData === 'undefined') {
            console.error("Portfolio data not found. Ensure data.js is loaded.");
            return;
        }

        portfolioGrid.innerHTML = ''; 
        if(featuredGrid) featuredGrid.innerHTML = '';

        // Render Top 2 into Featured
        const featuredItems = portfolioData.slice(0, 2);
        
        if (featuredGrid) {
            featuredItems.forEach((item, index) => {
                const bgUrl = getCardBgUrl(item);
                let bgStyle = bgUrl ? `background-image: url('${bgUrl}');` : '';
                
                const featuredHTML = `
                    <div class="featured-card" onclick="openModal('${item.id}')" style="animation-delay: ${index * 0.2}s; --cat-color: ${item.color};">
                        <div class="featured-card-bg" style="${bgStyle}"></div>
                        <div class="featured-card-overlay">
                            <span class="badge-custom">${item.badgeText}</span>
                            <h3 class="featured-card-title">${item.title}</h3>
                            <p class="featured-card-desc">${item.shortDesc || 'Click to view details and features.'}</p>
                        </div>
                    </div>
                `;
                featuredGrid.insertAdjacentHTML('beforeend', featuredHTML);
            });
        }

        // Render everything into main grid for filtering purposes
        portfolioData.forEach((item, index) => {
            const bgUrl = getCardBgUrl(item);
            let cardBgHTML = `<div class="image-placeholder" style="background-color: var(--glass-bg); display: flex; align-items: center; justify-content: center;"><i class="fas fa-code" style="font-size: 2rem; opacity: 0.2;"></i></div>`;
            
            if (bgUrl) {
                cardBgHTML = `<div class="image-placeholder" style="background-image: url('${bgUrl}'); background-size: cover; background-position: center; opacity: 0.7;"></div>`;
            }

            const itemHTML = `
                <div class="portfolio-item glass-card" data-category="${item.category}" style="animation-delay: ${index * 0.1}s; --cat-color: ${item.color};">
                    <div class="item-image-wrapper" style="cursor: pointer;" onclick="openModal('${item.id}')">
                        ${cardBgHTML}
                        <div class="hover-overlay-desc">
                            <p>Click for details</p>
                            <i class="fas fa-external-link-alt" style="margin-top: 10px; font-size: 1.5rem;"></i>
                        </div>
                    </div>
                    <div class="item-content">
                        <span class="badge-custom">${item.badgeText}</span>
                        <h3>${item.title}</h3>
                        <p>${item.shortDesc || 'No description provided.'}</p>
                        <div class="item-footer">
                            <button class="btn btn-outline btn-sm" onclick="openModal('${item.id}')">
                                <i class="fas fa-info-circle"></i> View Info
                            </button>
                        </div>
                    </div>
                </div>
            `;
            portfolioGrid.insertAdjacentHTML('beforeend', itemHTML);
        });

        // Setup transitions on rendered items
        document.querySelectorAll('.portfolio-item').forEach(item => {
            item.style.transition = 'opacity 0.3s ease, transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease';
        });
    }

    renderPortfolioItems();

    // ---- Filtering & Search ----
    const filterContainer = document.getElementById('filter-container');
    const searchInput = document.getElementById('searchInput');

    // Dynamically inject category filters based on folders found
    const navLinks = document.getElementById('nav-links');
    
    if (typeof portfolioCategories !== 'undefined') {
        portfolioCategories.forEach(cat => {
                // 1. Create Filter Button
                const btn = document.createElement('button');
                btn.className = 'filter-btn';
                btn.setAttribute('data-filter', cat.id);
                btn.textContent = cat.name;
                btn.style.setProperty('--cat-color', cat.color);
                filterContainer.appendChild(btn);
                
                // 2. Create Top Navbar Link
                if (navLinks) {
                    const li = document.createElement('li');
                    const a = document.createElement('a');
                    a.href = '#portfolio';
                    a.textContent = cat.name;
                    a.setAttribute('data-filter-target', cat.id);
                    a.style.setProperty('--cat-color', cat.color);
                
                // Clicking navbar link scrolls to portfolio and triggers filter
                a.addEventListener('click', (e) => {
                    e.preventDefault();
                    document.querySelector('#portfolio').scrollIntoView({ behavior: 'smooth' });
                    
                    // Trigger the corresponding filter button click
                    const targetBtn = document.querySelector(`.filter-btn[data-filter="${cat.id}"]`);
                    if (targetBtn) targetBtn.click();
                });
                
                li.appendChild(a);
                navLinks.appendChild(li);
            }
        });
        
        // Add permanent About link at the end
        if (navLinks) {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = '#about';
            a.textContent = 'About';
            a.addEventListener('click', (e) => {
                e.preventDefault();
                document.querySelector('#about').scrollIntoView({ behavior: 'smooth' });
            });
            li.appendChild(a);
            navLinks.appendChild(li);
        }
    }

    const filterBtns = document.querySelectorAll('.filter-btn');

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const filterValue = btn.getAttribute('data-filter');
            filterPortfolio(filterValue, searchInput.value.toLowerCase());
        });
    });

    searchInput.addEventListener('input', (e) => {
        const activeFilter = document.querySelector('.filter-btn.active').getAttribute('data-filter');
        filterPortfolio(activeFilter, e.target.value.toLowerCase());
    });

    function filterPortfolio(category, searchTerm) {
        const featuredSection = document.getElementById('featured');
        if (featuredSection) {
            featuredSection.style.display = (category === 'all' && !searchTerm) ? 'block' : 'none';
        }

        const items = document.querySelectorAll('.portfolio-item');
        
        items.forEach(item => {
            const itemCategory = item.getAttribute('data-category');
            const itemTitle = item.querySelector('h3').textContent.toLowerCase();
            const itemDesc = item.querySelector('p').textContent.toLowerCase();
            
            const matchesCategory = category === 'all' || itemCategory === category;
            const matchesSearch = itemTitle.includes(searchTerm) || itemDesc.includes(searchTerm);

            if (matchesCategory && matchesSearch) {
                item.style.display = 'flex';
                // Trigger a reflow for animation if needed
                setTimeout(() => {
                    item.style.opacity = '1';
                    item.style.transform = 'scale(1)';
                }, 10);
            } else {
                item.style.opacity = '0';
                item.style.transform = 'scale(0.9)';
                setTimeout(() => {
                    if (item.style.opacity === '0') {
                        item.style.display = 'none';
                    }
                }, 300); // Wait for transition
            }
        });
    }

    // ---- Modal Logic ----
    const modal = document.getElementById('item-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    
    // Make openModal globally available
    window.openModal = function(id) {
        const itemOptions = portfolioData.filter(i => i.id === id);
        if (itemOptions.length === 0) return;
        const item = itemOptions[0];

        let allGallery = [];
        if (item.gallery && Array.isArray(item.gallery)) allGallery = [...item.gallery];
        else if (item.gallery) allGallery = [item.gallery];
        
        // Ensure primary_media is in the gallery
        if (item.primary_media && !allGallery.includes(item.primary_media)) {
            allGallery.unshift(item.primary_media);
        }

        let currentMainMedia = item.primary_media || allGallery[0] || '';

        let currentMedia = item.primary_media || allGallery[0] || '';

        const renderModalMedia = (mediaItem) => {
            const container = document.getElementById('modal-media-container');
            if (!container) return;

            const url = typeof mediaItem === 'object' ? mediaItem.url : mediaItem;
            const type = typeof mediaItem === 'object' ? mediaItem.type : null;
            
            let html = '';
            let bgImage = '';

            if (url.includes('youtube.com') || url.includes('youtu.be')) {
                let videoId = '';
                if (url.includes('youtu.be/')) videoId = url.split('youtu.be/')[1].split(/[?#]/)[0];
                else if (url.includes('v=')) videoId = url.split('v=')[1].split('&')[0];
                
                if (videoId) {
                    html = `<iframe src="https://www.youtube.com/embed/${videoId}?rel=0&autoplay=1" frameborder="0" allowfullscreen allow="autoplay"></iframe>`;
                    bgImage = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
                }
            } else if (type === 'video' || url.toLowerCase().endsWith('.mp4') || url.toLowerCase().endsWith('.webm')) {
                html = `<video src="${url}" controls autoplay style="width:100%; height:100%; object-fit: contain;"></video>`;
                // Fallback for video bg: usually just black or a frame if we had thumbnails
            } else {
                html = `<img src="${url}" style="width:100%; height:100%; object-fit: contain;">`;
                bgImage = url;
            }

            container.innerHTML = `
                <div class="modal-media-bg" style="background-image: url('${bgImage}')"></div>
                ${html}
            `;
            container.style.setProperty('--cat-color', item.color);
            container.className = `modal-media`;
        };

        const renderGallery = () => {
            const pGallery = document.getElementById('modal-gallery');
            if (allGallery.length > 1) {
                pGallery.style.display = 'flex';
                pGallery.innerHTML = '';
                allGallery.forEach((mediaItem) => {
                    const url = typeof mediaItem === 'object' ? mediaItem.url : mediaItem;
                    const type = typeof mediaItem === 'object' ? mediaItem.type : null;
                    const isActive = (url === (typeof currentMedia === 'object' ? currentMedia.url : currentMedia)) ? 'active' : '';

                    const itemDiv = document.createElement('div');
                    itemDiv.className = `modal-gallery-item ${isActive}`;
                    
                    if (url.includes('youtube.com') || url.includes('youtu.be')) {
                        itemDiv.innerHTML = `<div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; background:#111;"><i class="fab fa-youtube" style="color:#ff0000; font-size:20px;"></i></div>`;
                    } else if (type === 'video' || url.toLowerCase().endsWith('.mp4') || url.toLowerCase().endsWith('.webm')) {
                        itemDiv.innerHTML = `<video src="${url}#t=0.1" preload="metadata"></video><i class="fas fa-play"></i>`;
                    } else {
                        itemDiv.innerHTML = `<img src="${url}">`;
                    }

                    itemDiv.addEventListener('click', () => {
                        currentMedia = mediaItem;
                        renderModalState();
                    });
                    pGallery.appendChild(itemDiv);
                });
            } else {
                pGallery.style.display = 'none';
                pGallery.innerHTML = '';
            }
        };

        const renderModalState = () => {
            renderModalMedia(currentMedia);
            renderGallery();
        };

        renderModalState();

        document.getElementById('modal-title').textContent = item.title;
        document.getElementById('modal-version').textContent = item.version || '1.0.0';
        
        // Populate Info
        const badge = document.getElementById('modal-badge');
        badge.className = `badge-custom`;
        badge.style.setProperty('--cat-color', item.color);
        badge.textContent = item.badgeText;

        // Render Markdown body
        document.getElementById('modal-tagline').textContent = item.shortDesc || '';
        document.getElementById('modal-tagline').style.setProperty('--cat-color', item.color);
        document.getElementById('modal-desc').innerHTML = marked.parse(item.markdownBody || '');

        // Populate Actions
        const actionsContainer = document.getElementById('modal-actions');
        actionsContainer.innerHTML = '';
        
        // Comprehensive link collection including legacy fields
        let allLinks = [...(item.links || [])];
        
        // If we have legacy links and NO new-style links, populate them
        if (allLinks.length === 0) {
            if (item.download_link) allLinks.push({ label: 'Download', url: item.download_link, type: 'primary' });
            if (item.workshop_link) allLinks.push({ label: 'Steam Workshop', url: item.workshop_link, type: 'secondary' });
        }

        allLinks.forEach(link => {
            const btn = document.createElement('a');
            btn.href = link.url;
            btn.target = '_blank';
            btn.className = `btn ${link.type === 'secondary' ? 'btn-secondary' : 'btn-primary'}`;
            btn.style.width = '100%';
            btn.style.justifyContent = 'center';
            btn.style.marginBottom = '10px';
            btn.innerHTML = `<i class="fas ${link.type === 'secondary' ? 'fa-external-link-alt' : 'fa-download'}"></i> ${link.label || 'Download'}`;
            actionsContainer.appendChild(btn);
        });

        // Show Modal
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden'; // Prevent background scrolling
    };

    function closeModal() {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
        // Stop video/audio playback by clearing iframe
        setTimeout(() => {
            const mediaContainer = document.getElementById('modal-media-container');
            if (mediaContainer) mediaContainer.innerHTML = '';
        }, 300);
    }

    closeModalBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(); // Click outside to close
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
    });

    // ---- Mobile Navbar Scroll effect ----
    const nav = document.querySelector('.glass-nav');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            nav.style.padding = '0.5rem 0';
            nav.style.background = 'var(--glass-bg)';
        } else {
            nav.style.padding = '1rem 0';
            nav.style.background = 'transparent';
        }
    });

    // ---- Smooth scrolling ----
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const targetId = this.getAttribute('href');
            if (targetId === '#' || targetId === '') return;
            
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                e.preventDefault();
                targetElement.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });
});
