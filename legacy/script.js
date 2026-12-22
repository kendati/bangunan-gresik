/* ================================================================
   JELAJAH GRESIK — VIRTUAL TOUR 360° v4
   Data destinasi terpusat di TOUR_DATA. Ganti data + file panorama
   tanpa perlu mengubah logika UI.

   NAMA : [ISI NAMA]
   NIM  : [ISI NIM]
   KELAS: IF209
   MATA KULIAH: Pemrograman Web 1
   ================================================================ */

const SETTINGS = {
  title: 'Jelajah Gresik',
  subtitle: 'Jelajahi bangunan dan fasilitas pemerintah Kabupaten Gresik secara imersif dalam 360°.',
  startScene: 'home',
  homeScene: 'home',
  logo: 'assets/logo/logo.svg',
  backgroundAudio: 'assets/audio/jelajah-gresik-sample.wav',
  autoRotate: true,
  autoRotateDelay: 5000,
  autoRotateSpeed: 1.5
};

/* ================================================================
   KOORDINAT PETA MANUAL
   ---------------------------------------------------------------
   Isi latitude (lat) dan longitude (lng) dari Google Maps / GPS.
   Tidak ada database. Semua koordinat berada di file ini.

   Contoh:
      coordinates: { lat: -7.1546, lng: 112.6560 }

   Catatan:
   - Leaflet memakai WGS84 decimal degrees.
   - Gunakan angka desimal, bukan derajat-menit-detik.
   - Untuk lokasi baru, tambahkan coordinates ke scene terkait.
   ================================================================ */
const MAP_CENTER = [-7.1650, 112.6470]; // pusat awal, kira-kira di tengah 4 bangunan - silakan ubah
const MAP_ZOOM = 13;

// Contoh koordinat awal untuk DEMO — PERKIRAAN, BELUM DIVERIFIKASI.
// Wajib dicek ulang dan diganti dengan koordinat GPS/Google Maps yang akurat
// untuk setiap bangunan sebelum situs ini dipublikasikan.
const MANUAL_COORDINATES = {
  gelora:        { lat: -7.1780, lng: 112.6295 }, // Gelora Joko Samudro
  islamicCenter: { lat: -7.1610, lng: 112.6455 }, // Islamic Center Gresik
  sekolahRakyat: { lat: -7.1650, lng: 112.6600 }, // Sekolah Rakyat Gresik
  pendopo:       { lat: -7.1547, lng: 112.6538 }  // Pendopo Kabupaten Gresik
};




/* ================================================================
   LOGIKA HOTSPOT MANUAL — TANPA DATABASE
   ---------------------------------------------------------------
   Hotspot ditempatkan memakai pitch + yaw di setiap scene.

   PENTING UNTUK PANNELLUM:
   yaw   = arah horizontal, -180 ... 180 derajat
   pitch = arah vertikal,  -90 ... 90 derajat
            +90 = lurus KE ATAS
             0  = garis horizon
            -90 = lurus KE BAWAH / tanah

   Jadi kalau kamu ingin hotspot tepat ke bangunan yang terlihat di bawah
   kamera, misalnya arah horizontal 90° dan menunduk ke tanah, contohnya:
      { type:'scene', pitch:-35, yaw:90, sceneId:'sceneLain' }

   Contoh hotspot 360 → 360:
      {
        type:'scene',
        pitch:-20,
        yaw:90,
        sceneId:'setigi',
        text:'Lanjut ke bangunan lain'
      }

   Contoh hotspot FOTO:
      {
        type:'photo',
        pitch:-10,
        yaw:40,
        image:'assets/images/gelora-detail.jpg',
        caption:'Informasi foto bangunan.'
      }

   Contoh hotspot INFO:
      {
        type:'info',
        pitch:-8,
        yaw:120,
        title:'Bangunan A',
        text:'Deskripsi objek.'
      }

   Tidak ada penyimpanan server. Perubahan hotspot harus diubah di
   script.js lalu di-commit ke GitHub agar versi online ikut berubah.
   ================================================================ */

/* ================================================================
   DATA UTAMA — BAGIAN INI YANG PALING SERING KAMU EDIT
   image = FOTO 360 equirectangular 2:1
   thumb = thumbnail biasa/360
   source = sumber materi
   mapPosition = posisi pin dalam persen pada denah
   hotspots = titik interaktif di dalam panorama
   ================================================================ */
const TOUR_DATA = {
  home: {
    title: 'Selamat Datang di Gresik', category: 'Beranda', description: 'Pintu masuk virtual untuk menjelajahi bangunan dan fasilitas pemerintah Kabupaten Gresik: gelanggang olahraga, pusat ibadah, pendidikan, dan pusat pemerintahan.',
    image: 'assets/panoramas/home.jpg', thumb: 'assets/panoramas/home.jpg',
    initialView: { pitch: 0, yaw: 0, hfov: 105 },
    menu: [
      {number:'01', label:'Gelora Joko Samudro', sceneId:'gelora', pitch:10, yaw:-52},
      {number:'02', label:'Islamic Center Gresik', sceneId:'islamicCenter', pitch:5, yaw:-52},
      {number:'03', label:'Sekolah Rakyat Gresik', sceneId:'sekolahRakyat', pitch:0, yaw:-52},
      {number:'04', label:'Pendopo Kabupaten Gresik', sceneId:'pendopo', pitch:-5, yaw:-52}
    ], hotspots: []
  },

  gelora: { title:'Gelora Joko Samudro', category:'Olahraga', description:'Stadion utama Kabupaten Gresik yang digunakan untuk pertandingan sepak bola, latihan atlet, dan berbagai kegiatan olahraga serta acara besar masyarakat.', area:'Kebomas, Gresik', ticket:'Sesuai jadwal event/latihan*', hours:'Kondisional — mengikuti jadwal event*', image:'assets/panoramas/gelora.jpg', thumb:'assets/panoramas/gelora.jpg', mapPosition:{x:30,y:55}, source:'https://gresikkab.go.id/', initialView:{pitch:0,yaw:0,hfov:105}, hotspots:[
    {type:'video', pitch:-4, yaw:38, text:'Video', video:'assets/videos/jelajah-gresik-sample.mp4'},
    {type:'photo', pitch:6, yaw:-30, text:'Foto detail', image:'assets/images/gelora-detail.jpg', caption:'Contoh hotspot foto. Ganti dengan foto dokumentasi Gelora Joko Samudro yang asli.'}
  ] },
  islamicCenter: { title:'Islamic Center Gresik', category:'Ibadah', description:'Pusat kegiatan keagamaan dan syiar Islam di Kabupaten Gresik, meliputi masjid utama, ruang kajian, dan fasilitas penunjang ibadah masyarakat.', area:'Gresik', ticket:'Gratis', hours:'04.00–21.00 WIB (mengikuti jam ibadah)*', image:'assets/panoramas/islamic-center.jpg', thumb:'assets/panoramas/islamic-center.jpg', mapPosition:{x:50,y:45}, source:'https://gresikkab.go.id/', initialView:{pitch:0,yaw:0,hfov:105}, hotspots:[] },
  sekolahRakyat: { title:'Sekolah Rakyat Gresik', category:'Pendidikan', description:'Fasilitas pendidikan pemerintah yang menyediakan akses belajar bagi masyarakat, dilengkapi ruang kelas dan sarana penunjang kegiatan belajar-mengajar.', area:'Gresik', ticket:'Kunjungan dengan izin pihak sekolah*', hours:'07.00–15.00 WIB (hari efektif sekolah)*', image:'assets/panoramas/sekolah-rakyat.jpg', thumb:'assets/panoramas/sekolah-rakyat.jpg', mapPosition:{x:62,y:62}, source:'https://gresikkab.go.id/', initialView:{pitch:0,yaw:0,hfov:105}, hotspots:[] },
  pendopo: { title:'Pendopo Kabupaten Gresik', category:'Pemerintahan', description:'Bangunan resmi pusat pemerintahan Kabupaten Gresik, digunakan untuk kegiatan seremonial, penerimaan tamu resmi, dan acara kedinasan Pemkab Gresik.', area:'Gresik', ticket:'Kunjungan resmi / izin Pemkab*', hours:'Jam kerja 08.00–16.00 WIB*', image:'assets/panoramas/pendopo.jpg', thumb:'assets/panoramas/pendopo.jpg', mapPosition:{x:45,y:40}, source:'https://gresikkab.go.id/', initialView:{pitch:0,yaw:0,hfov:105}, hotspots:[
    {type:'photo', pitch:8, yaw:30, image:'assets/images/pendopo-detail.jpg', caption:'Contoh hotspot foto. Ganti dengan foto dokumentasi Pendopo Kabupaten Gresik yang asli.'}
  ] }
};

// Menyatukan koordinat manual ke masing-masing data scene (TOUR_DATA[id].coordinates),
// supaya marker di peta Leaflet punya lat/lng untuk ditampilkan.
Object.entries(MANUAL_COORDINATES).forEach(([id, coord]) => {
  if (TOUR_DATA[id]) TOUR_DATA[id].coordinates = coord;
});

let viewer=null, currentScene=SETTINGS.startScene, rotateTimer=null, isRotating=false, gyroEnabled=false, activeCategory='Semua', favorites=new Set(JSON.parse(localStorage.getItem('gresik-favorites')||'[]')), favoritesOnly=false;
let leafletMap=null, osmLayer=null, satelliteLayer=null, currentMapLayer='osm', mapMarkersLayer=null, userMarker=null;
const $=id=>document.getElementById(id);

const splash=$('splash'), loading=$('loading'), bgAudio=$('bgAudio');
$('splashTitle').textContent=SETTINGS.title; $('splashSubtitle').textContent=SETTINGS.subtitle; $('splashLogo').src=SETTINGS.logo;

function escapeHtml(v=''){return String(v).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
function destinations(){return Object.entries(TOUR_DATA).filter(([id])=>id!=='home');}
function categories(){return ['Semua',...new Set(destinations().map(([,s])=>s.category))];}
function showToast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(showToast.t);showToast.t=setTimeout(()=>t.classList.remove('show'),2200);}
function favorite(id){if(favorites.has(id))favorites.delete(id);else favorites.add(id);localStorage.setItem('gresik-favorites',JSON.stringify([...favorites]));renderSceneList();updateFavoriteUI();}
function isFav(id){return favorites.has(id)}
function renderFilters(){ $('categoryFilters').innerHTML=categories().map(c=>`<button class="chip ${c===activeCategory?'active':''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join(''); document.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{activeCategory=b.dataset.cat;renderFilters();renderSceneList();}); }
function renderSceneList(){const q=$('searchInput').value.trim().toLowerCase();const list=destinations().filter(([id,s])=>(activeCategory==='Semua'||s.category===activeCategory)&&(!favoritesOnly||isFav(id))&&(`${s.title} ${s.category} ${s.area||''}`.toLowerCase().includes(q)));$('sceneList').innerHTML=list.map(([id,s],i)=>`<article class="scene-card ${currentScene===id?'active':''}" data-id="${id}"><img src="${s.thumb}" alt="${escapeHtml(s.title)}" onerror="this.src='assets/panoramas/fallback.jpg'"><div><span class="scene-num">${String(i+1).padStart(2,'0')} · ${escapeHtml(s.category)}</span><h3>${escapeHtml(s.title)}</h3><p>${escapeHtml(s.area||'Kabupaten Gresik')}</p></div><button class="fav-mini ${isFav(id)?'active':''}" data-fav="${id}" aria-label="Favorit"><i class="fa-${isFav(id)?'solid':'regular'} fa-heart"></i></button></article>`).join('')||`<div style="padding:28px;text-align:center;color:#8196a5;font-size:12px">Tidak ada destinasi yang cocok.</div>`;document.querySelectorAll('.scene-card').forEach(c=>c.onclick=e=>{if(e.target.closest('[data-fav]'))return;goToScene(c.dataset.id);closeSidebar()});document.querySelectorAll('[data-fav]').forEach(b=>b.onclick=e=>{e.stopPropagation();favorite(b.dataset.fav)});$('favoriteCount').textContent=`${favorites.size} favorit`;}
function updateFavoriteUI(){const fav=$('favoriteBtn'),detailFav=$('detailFavorite');if(isFav(currentScene)){fav.innerHTML='<i class="fa-solid fa-heart"></i>';fav.style.color='var(--danger)';detailFav.innerHTML='<i class="fa-solid fa-heart"></i> Tersimpan';}else{fav.innerHTML='<i class="fa-regular fa-heart"></i>';fav.style.color='';detailFav.innerHTML='<i class="fa-regular fa-heart"></i> Favorit';} }

function buildPannellum(){const scenes={};Object.entries(TOUR_DATA).forEach(([id,s])=>{const hs=[];(s.hotspots||[]).forEach(h=>{if(h.type==='scene')hs.push({type:'scene',pitch:h.pitch,yaw:h.yaw,text:h.text||'Pindah lokasi',sceneId:h.sceneId,cssClass:'hotspot-nav',createTooltipFunc:(el,args)=>{el.innerHTML='<i class="fa-solid fa-arrow-right"></i>'}});if(h.type==='info')hs.push({type:'info',pitch:h.pitch,yaw:h.yaw,cssClass:'hotspot-info',createTooltipFunc:el=>el.innerHTML='<i class="fa-solid fa-info"></i>',clickHandlerFunc:()=>openInfo(h)});if(h.type==='photo')hs.push({type:'info',pitch:h.pitch,yaw:h.yaw,cssClass:'hotspot-photo',createTooltipFunc:el=>el.innerHTML='<i class="fa-solid fa-image"></i>',clickHandlerFunc:()=>openPhoto(h)});if(h.type==='video')hs.push({type:'info',pitch:h.pitch,yaw:h.yaw,cssClass:'hotspot-video',createTooltipFunc:el=>el.innerHTML='<i class="fa-solid fa-video"></i>',clickHandlerFunc:()=>openVideo(h)});});(s.menu||[]).forEach(m=>hs.push({type:'info',pitch:m.pitch,yaw:m.yaw,cssClass:'hotspot-menu',createTooltipFunc:el=>el.textContent=`${m.number}  ${m.label}`,clickHandlerFunc:()=>goToScene(m.sceneId)}));scenes[id]={title:s.title,type:'equirectangular',panorama:s.image,pitch:s.initialView?.pitch??0,yaw:s.initialView?.yaw??0,hfov:s.initialView?.hfov??105,autoLoad:true,hotSpots:hs};});return {default:{firstScene:SETTINGS.startScene,showControls:false,autoLoad:true,minHfov:45,maxHfov:120},scenes};}

function init(){loading.classList.remove('is-hidden');viewer=pannellum.viewer('viewer',buildPannellum());viewer.on('load',()=>{loading.classList.add('is-hidden');resetRotate();updateHUD()});viewer.on('scenechange',id=>{currentScene=id;updateSceneUI();renderSceneList();resetRotate();});viewer.on('error',e=>{loading.classList.add('is-hidden');showToast('Panorama gagal dimuat. Periksa nama file foto 360.');console.error(e)});['mousedown','touchstart','wheel'].forEach(ev=>$('viewer').addEventListener(ev,()=>{if(isRotating)stopRotate();resetRotate()},{passive:true}));setInterval(updateHUD,250);buildMap();updateSceneUI();}
function goToScene(id){if(!viewer||!TOUR_DATA[id])return;viewer.loadScene(id);closeDetail();}
function updateSceneUI(){const s=TOUR_DATA[currentScene]||TOUR_DATA.home;$('sceneTitle').textContent=s.title;$('categoryPill').textContent=(s.category||'BERANDA').toUpperCase();$('sceneCount').textContent=currentScene==='home'?'HOME':`${String(destinations().findIndex(([id])=>id===currentScene)+1).padStart(2,'0')} / ${destinations().length}`;updateFavoriteUI();updateDetail();updateHUD();document.querySelectorAll('.scene-card').forEach(c=>c.classList.toggle('active',c.dataset.id===currentScene));if(leafletMap && $('mapPanel').classList.contains('open')) focusMapOnScene(currentScene);}
function updateHUD(){if(!viewer)return;let yaw=((viewer.getYaw()%360)+360)%360;$('yawReadout').textContent=`${Math.round(yaw)}°`;let idx=destinations().findIndex(([id])=>id===currentScene);$('progressFill').style.width=currentScene==='home'?'0%':`${((idx+1)/destinations().length)*100}%`;}
function resetRotate(){clearTimeout(rotateTimer);if(isRotating)stopRotate();if(SETTINGS.autoRotate)rotateTimer=setTimeout(startRotate,SETTINGS.autoRotateDelay)}
function startRotate(){if(!viewer||isRotating)return;viewer.startAutoRotate(SETTINGS.autoRotateSpeed);isRotating=true;$('rotateBtn').classList.add('active');}
function stopRotate(){viewer?.stopAutoRotate();isRotating=false;$('rotateBtn').classList.remove('active');}

function updateDetail(){const s=TOUR_DATA[currentScene]||TOUR_DATA.home;$('detailImage').src=s.thumb||s.image;$('detailTitle').textContent=s.title;$('detailCategory').textContent=s.category||'Beranda';$('detailDescription').textContent=s.description||'';$('detailTicket').textContent=s.ticket||'—';$('detailHours').textContent=s.hours||'—';$('detailArea').textContent=s.area||'Gresik';$('detailSource').href=s.source||'https://gresikkab.go.id/';}
function openDetail(){if(currentScene==='home'){openHow();return}$('detailPanel').classList.add('open');$('detailPanel').setAttribute('aria-hidden','false');stopRotate()}
function closeDetail(){$('detailPanel').classList.remove('open');$('detailPanel').setAttribute('aria-hidden','true');}
function openInfo(h){$('modalContent').innerHTML=`<span class="eyebrow">INFORMASI</span><h3>${escapeHtml(h.title||'Informasi')}</h3><p>${escapeHtml(h.text||'')}</p>`;$('modal').classList.remove('is-hidden');stopRotate()}
function openPhoto(h){$('modalContent').innerHTML=`<img src="${h.image}" style="width:100%;border-radius:14px;max-height:65vh;object-fit:contain"><p>${escapeHtml(h.caption||'')}</p>`;$('modal').classList.remove('is-hidden');stopRotate()}
function openVideo(h){$('modalContent').innerHTML=`<video src="${h.video}" controls autoplay style="width:100%;border-radius:14px;max-height:65vh"></video>`;$('modal').classList.remove('is-hidden');stopRotate()}
function openHow(){$('modalContent').innerHTML=`<span class="eyebrow">PANDUAN</span><h3>Cara menggunakan Virtual Tour</h3><ul><li>Geser panorama dengan mouse atau jari untuk melihat 360°.</li><li>Gunakan roda mouse atau tombol +/− untuk zoom.</li><li>Klik hotspot panah untuk berpindah lokasi.</li><li>Gunakan menu kiri untuk mencari dan memfilter destinasi.</li><li>Gunakan Peta untuk melihat marker lokasi bangunan, pilih OSM atau Satelit; arahkan kursor ke marker untuk melihat nama bangunan, lalu klik marker untuk langsung membuka Virtual Tour 360°-nya.</li><li>Ganti foto 360 di folder <code>assets/panoramas</code>, sesuaikan path pada <code>TOUR_DATA</code>, dan ubah koordinat di <code>MANUAL_COORDINATES</code>.</li></ul>`;$('modal').classList.remove('is-hidden')}

function initLeafletMap(){
  if(leafletMap || !window.L) return;
  leafletMap = L.map('leafletMap', { zoomControl:true, attributionControl:true }).setView(MAP_CENTER, MAP_ZOOM);

  osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  });

  satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: 'Tiles &copy; Esri'
  });

  osmLayer.addTo(leafletMap);
  mapMarkersLayer = L.layerGroup().addTo(leafletMap);

  $('osmLayerBtn').onclick = () => setMapLayer('osm');
  $('satLayerBtn').onclick = () => setMapLayer('satellite');
  $('mapLocateBtn').onclick = locateUser;
  buildLeafletMarkers();

  setTimeout(() => leafletMap.invalidateSize(), 250);
}

function setMapLayer(which){
  if(!leafletMap) return;
  if(which === 'satellite'){
    if(leafletMap.hasLayer(osmLayer)) leafletMap.removeLayer(osmLayer);
    satelliteLayer.addTo(leafletMap);
    currentMapLayer = 'satellite';
  }else{
    if(leafletMap.hasLayer(satelliteLayer)) leafletMap.removeLayer(satelliteLayer);
    osmLayer.addTo(leafletMap);
    currentMapLayer = 'osm';
  }
  $('osmLayerBtn').classList.toggle('active', currentMapLayer==='osm');
  $('satLayerBtn').classList.toggle('active', currentMapLayer==='satellite');
}

function categoryIcon(category){
  const map = {
    'Olahraga': 'fa-futbol',
    'Ibadah': 'fa-mosque',
    'Pendidikan': 'fa-graduation-cap',
    'Pemerintahan': 'fa-landmark'
  };
  return map[category] || 'fa-landmark';
}

function buildLeafletMarkers(){
  if(!leafletMap || !mapMarkersLayer) return;
  mapMarkersLayer.clearLayers();

  destinations().forEach(([id,s],i)=>{
    if(!s.coordinates || !Number.isFinite(Number(s.coordinates.lat)) || !Number.isFinite(Number(s.coordinates.lng))) return;

    const safeTitle = escapeHtml(s.title);
    const govIcon = L.divIcon({
      className: 'gov-marker-icon',
      html: `<span class="gov-marker-pin"><i class="fa-solid ${categoryIcon(s.category)}"></i></span>`,
      iconSize: [34,34],
      iconAnchor: [17,32],
      tooltipAnchor: [0,-30]
    });

    const marker = L.marker([s.coordinates.lat, s.coordinates.lng], {title:s.title, icon:govIcon});

    // Hover -> preview nama bangunan. Klik -> langsung buka Virtual Tour.
    marker.bindTooltip(safeTitle, {direction:'top', offset:[0,-6], opacity:0.96});
    marker.on('click', ()=>{ goToScene(id); closeMap(); });
    marker.addTo(mapMarkersLayer);
  });

  $('mapLegend').innerHTML = destinations().filter(([id,s])=>s.coordinates).map(([id,s],i)=>`
    <div class="legend-row">
      <span class="legend-dot"></span>
      <span><strong>${String(i+1).padStart(2,'0')} · ${escapeHtml(s.title)}</strong><br>${Number(s.coordinates.lat).toFixed(6)}, ${Number(s.coordinates.lng).toFixed(6)}</span>
    </div>
  `).join('');
}

function focusMapOnScene(id){
  const s = TOUR_DATA[id];
  if(!leafletMap || !s?.coordinates) return;
  leafletMap.setView([s.coordinates.lat, s.coordinates.lng], Math.max(13, leafletMap.getZoom()));
}

function locateUser(){
  if(!leafletMap){ showToast('Peta belum siap.'); return; }
  if(!navigator.geolocation){ showToast('Browser tidak mendukung geolocation.'); return; }
  navigator.geolocation.getCurrentPosition(pos=>{
    const lat=pos.coords.latitude, lng=pos.coords.longitude;
    if(userMarker) userMarker.remove();
    userMarker=L.circleMarker([lat,lng], {radius:8, color:'#fff', weight:2, fillColor:'#32d6a2', fillOpacity:.95});
    userMarker.bindPopup('<strong>Lokasi perangkat</strong><div class="popup-meta">'+lat.toFixed(6)+', '+lng.toFixed(6)+'</div>').addTo(leafletMap).openPopup();
    leafletMap.setView([lat,lng], 15);
  }, ()=>{
    showToast('Lokasi tidak dapat diakses. Izinkan Location di browser.');
  }, {enableHighAccuracy:true, timeout:10000});
}

function buildMap(){
  initLeafletMap();
  if(leafletMap) buildLeafletMarkers();
}

function openSidebar(){$('sidebar').classList.add('open');$('drawerOverlay').classList.add('show');closeMap();}function closeSidebar(){$('sidebar').classList.remove('open');$('drawerOverlay').classList.remove('show');}function openMap(){$('mapPanel').classList.add('open');$('mapOverlay').classList.add('show');closeSidebar();initLeafletMap();setTimeout(()=>{if(leafletMap){leafletMap.invalidateSize();focusMapOnScene(currentScene)}},260);}function closeMap(){$('mapPanel').classList.remove('open');$('mapOverlay').classList.remove('show');}
async function shareCurrent(){const s=TOUR_DATA[currentScene];const url=new URL(location.href);url.hash=currentScene;try{if(navigator.share)await navigator.share({title:s.title,text:`Jelajah ${s.title} melalui Virtual Tour 360° Gresik`,url:url.href});else{await navigator.clipboard.writeText(url.href);showToast('Link lokasi disalin.')}}catch(e){}}
function nextScene(dir=1){const ids=destinations().map(([id])=>id);let i=ids.indexOf(currentScene);if(i<0)i=0;goToScene(ids[(i+dir+ids.length)%ids.length]);}

$('startBtn').onclick=()=>{splash.classList.add('is-hidden');['topbar','hud','controls','homeBtn'].forEach(id=>$(id).classList.remove('is-hidden'));init();if(SETTINGS.backgroundAudio){bgAudio.src=SETTINGS.backgroundAudio;bgAudio.play().catch(()=>{})}};
$('howBtn').onclick=openHow;$('menuBtn').onclick=openSidebar;$('closeSidebar').onclick=closeSidebar;$('drawerOverlay').onclick=closeSidebar;$('mapBtn').onclick=openMap;$('closeMap').onclick=closeMap;$('mapOverlay').onclick=closeMap;$('infoBtn').onclick=openDetail;$('closeDetail').onclick=closeDetail;$('favoriteBtn').onclick=()=>currentScene!=='home'&&favorite(currentScene);$('detailFavorite').onclick=()=>currentScene!=='home'&&favorite(currentScene);$('shareBtn').onclick=shareCurrent;$('detailShare').onclick=shareCurrent;$('searchInput').oninput=renderSceneList;$('favoritesOnly').onclick=()=>{favoritesOnly=!favoritesOnly;$('favoritesOnly').style.color=favoritesOnly?'var(--accent)':'';renderSceneList()};$('zoomIn').onclick=()=>{stopRotate();viewer?.setHfov(Math.max(45,viewer.getHfov()-10),180)};$('zoomOut').onclick=()=>{stopRotate();viewer?.setHfov(Math.min(120,viewer.getHfov()+10),180)};$('rotateBtn').onclick=()=>isRotating?stopRotate():startRotate();$('fullscreenBtn').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();$('prevBtn').onclick=()=>nextScene(-1);$('nextBtn').onclick=()=>nextScene(1);$('homeBtn').onclick=()=>goToScene(SETTINGS.homeScene);$('audioBtn').onclick=()=>{if(!SETTINGS.backgroundAudio){showToast('Belum ada musik latar. Isi SETTINGS.backgroundAudio.');return}if(bgAudio.paused){bgAudio.play();$('audioBtn').innerHTML='<i class="fa-solid fa-volume-high"></i>'}else{bgAudio.pause();$('audioBtn').innerHTML='<i class="fa-solid fa-volume-xmark"></i>'}};$('modalClose').onclick=()=>$('modal').classList.add('is-hidden');$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').classList.add('is-hidden')};

document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSidebar();closeMap();closeDetail();$('modal').classList.add('is-hidden')}if(e.key==='ArrowRight')nextScene(1);if(e.key==='ArrowLeft')nextScene(-1);if(e.key==='f'||e.key==='F')document.documentElement.requestFullscreen?.();});
renderFilters();renderSceneList();
