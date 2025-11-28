// グローバル変数
let map;
let markers = [];
let infoWindows = [];
let currentLocation = { lat: 35.6812, lng: 139.7671 }; // デフォルト: 東京
let placesData = []; // 店舗データを保存
const API_BASE_URL = window.location.origin;

// DOM要素
const searchInput = document.getElementById('searchInput');
const searchButton = document.getElementById('searchButton');
const searchStatus = document.getElementById('searchStatus');
const sidebar = document.getElementById('sidebar');
const closeSidebar = document.getElementById('closeSidebar');
const resultsList = document.getElementById('resultsList');
const resultsTitle = document.getElementById('resultsTitle');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingMessage = document.getElementById('loadingMessage');
const placeDetails = document.getElementById('placeDetails');

// Google Maps APIを読み込む
async function loadGoogleMapsScript() {
    try {
        // サーバーからGoogle Maps APIキーを取得
        const response = await fetch(`${API_BASE_URL}/api/google-maps-key`);

        if (!response.ok) {
            throw new Error('Google Maps APIキーの取得に失敗しました');
        }

        const data = await response.json();
        const apiKey = data.apiKey;

        // Google Maps APIスクリプトを動的に読み込む
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=initializeMap`;
        script.async = true;
        script.defer = true;

        script.onerror = () => {
            showStatus('Google Maps APIの読み込みに失敗しました', 'error');
        };

        document.head.appendChild(script);

    } catch (error) {
        console.error('Error loading Google Maps:', error);
        showStatus(error.message || 'Google Maps APIの読み込みに失敗しました', 'error');
    }
}

// Google Maps初期化コールバック
window.initializeMap = async function() {
    // 現在位置を取得
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                currentLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                createMap();
            },
            () => {
                // 位置情報が取得できない場合はデフォルト位置を使用
                createMap();
            }
        );
    } else {
        createMap();
    }
};

// 地図を作成
function createMap() {
    map = new google.maps.Map(document.getElementById('map'), {
        center: currentLocation,
        zoom: 14,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true,
        styles: [
            {
                featureType: 'poi',
                elementType: 'labels',
                stylers: [{ visibility: 'off' }]
            }
        ]
    });

    // 現在地マーカーを追加
    new google.maps.Marker({
        position: currentLocation,
        map: map,
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: '#4285f4',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2
        }
    });
}

// イベントリスナー
searchButton.addEventListener('click', handleSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleSearch();
    }
});
closeSidebar.addEventListener('click', () => {
    sidebar.classList.remove('show');
});

// 検索処理
async function handleSearch() {
    const productName = searchInput.value.trim();

    if (!productName) {
        showStatus('商品名を入力してください', 'error');
        return;
    }

    try {
        showLoading('検索キーワードを生成中...');

        // Step 1: ChatGPT APIで検索キーワードを生成
        const searchQuery = await generateSearchQuery(productName);

        showLoading(`「${searchQuery}」で店舗を検索中...`);

        // Step 2: Google Places APIで店舗を検索
        const places = await searchPlaces(searchQuery);

        hideLoading();

        if (places.length === 0) {
            showStatus('店舗が見つかりませんでした', 'error');
            return;
        }

        // Step 3: 結果を表示
        displayResults(places, productName, searchQuery);
        showStatus(`${places.length}件の店舗が見つかりました`, 'success');

    } catch (error) {
        hideLoading();
        console.error('Search error:', error);
        showStatus(error.message || '検索中にエラーが発生しました', 'error');
    }
}

// ChatGPT APIで検索キーワードを生成
async function generateSearchQuery(productName) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/generate-search-query`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ productName })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'キーワード生成に失敗しました');
        }

        const data = await response.json();
        return data.searchQuery;
    } catch (error) {
        throw new Error(`キーワード生成エラー: ${error.message}`);
    }
}

// Google Places APIで店舗を検索
async function searchPlaces(query) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/search-places`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query,
                location: currentLocation
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || '店舗検索に失敗しました');
        }

        const data = await response.json();
        return data.places;
    } catch (error) {
        throw new Error(`店舗検索エラー: ${error.message}`);
    }
}

// 検索結果を表示
function displayResults(places, productName, searchQuery) {
    // 既存のマーカーとInfoWindowをクリア
    clearMarkers();

    // 詳細情報を非表示
    hidePlaceDetails();

    // 店舗データを保存
    placesData = places;

    // サイドバーのタイトルを更新
    resultsTitle.textContent = `「${productName}」の検索結果`;

    // 結果リストを作成
    resultsList.innerHTML = '';
    const bounds = new google.maps.LatLngBounds();

    places.forEach((place, index) => {
        // リストアイテムを作成
        const item = createPlaceListItem(place, index);
        resultsList.appendChild(item);

        // マーカーを作成
        const marker = createMarker(place, index);
        markers.push(marker);

        // 境界を拡張
        bounds.extend(marker.getPosition());

        // クリックイベント
        item.addEventListener('click', () => {
            selectPlace(index);
        });
    });

    // 地図の表示範囲を調整
    map.fitBounds(bounds);

    // サイドバーを表示
    sidebar.classList.add('show');
}

// リストアイテムを作成
function createPlaceListItem(place, index) {
    const item = document.createElement('div');
    item.className = 'place-item';
    item.dataset.index = index;

    const name = document.createElement('div');
    name.className = 'place-name';
    name.textContent = place.name;

    const address = document.createElement('div');
    address.className = 'place-address';
    address.textContent = place.formatted_address || place.vicinity || '';

    const info = document.createElement('div');
    info.className = 'place-info';

    if (place.rating) {
        const rating = document.createElement('div');
        rating.className = 'place-rating';
        if (place.rating >= 4.0) {
            rating.classList.add('high');
        }
        rating.innerHTML = `⭐ ${place.rating}`;
        info.appendChild(rating);
    }

    if (place.user_ratings_total) {
        const reviews = document.createElement('div');
        reviews.textContent = `(${place.user_ratings_total}件)`;
        info.appendChild(reviews);
    }

    if (place.opening_hours) {
        const status = document.createElement('div');
        status.textContent = place.opening_hours.open_now ? '営業中' : '営業時間外';
        status.style.color = place.opening_hours.open_now ? '#0f9d58' : '#d93025';
        info.appendChild(status);
    }

    item.appendChild(name);
    item.appendChild(address);
    if (info.children.length > 0) {
        item.appendChild(info);
    }

    return item;
}

// マーカーを作成
function createMarker(place, index) {
    const position = {
        lat: place.geometry.location.lat,
        lng: place.geometry.location.lng
    };

    const marker = new google.maps.Marker({
        position: position,
        map: map,
        title: place.name,
        label: {
            text: String(index + 1),
            color: 'white',
            fontSize: '12px',
            fontWeight: 'bold'
        },
        animation: google.maps.Animation.DROP
    });

    // InfoWindowを作成
    const infoWindow = new google.maps.InfoWindow({
        content: createInfoWindowContent(place)
    });

    infoWindows.push(infoWindow);

    // マーカークリックでInfoWindowを表示
    marker.addListener('click', () => {
        closeAllInfoWindows();
        infoWindow.open(map, marker);
        selectPlace(index);
    });

    return marker;
}

// InfoWindowのコンテンツを作成
function createInfoWindowContent(place) {
    let content = `<div class="custom-info-window">`;
    content += `<div class="info-window-title">${place.name}</div>`;

    if (place.formatted_address || place.vicinity) {
        content += `<div class="info-window-address">${place.formatted_address || place.vicinity}</div>`;
    }

    if (place.rating) {
        content += `<div class="info-window-rating">⭐ ${place.rating}`;
        if (place.user_ratings_total) {
            content += ` (${place.user_ratings_total}件)`;
        }
        content += `</div>`;
    }

    if (place.opening_hours) {
        const isOpen = place.opening_hours.open_now;
        content += `<div class="info-window-status ${isOpen ? 'open' : 'closed'}">`;
        content += isOpen ? '営業中' : '営業時間外';
        content += `</div>`;
    }

    content += `</div>`;
    return content;
}

// 場所を選択
function selectPlace(index) {
    // すべてのリストアイテムから選択状態を削除
    document.querySelectorAll('.place-item').forEach(item => {
        item.classList.remove('selected');
    });

    // 選択されたアイテムに選択状態を追加
    const selectedItem = document.querySelector(`.place-item[data-index="${index}"]`);
    if (selectedItem) {
        selectedItem.classList.add('selected');
        selectedItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // マーカーをバウンスさせる
    const marker = markers[index];
    if (marker) {
        marker.setAnimation(google.maps.Animation.BOUNCE);
        setTimeout(() => marker.setAnimation(null), 700);

        // 地図の中心を移動
        map.panTo(marker.getPosition());
        map.setZoom(16);
    }

    // 詳細情報を表示
    const place = placesData[index];
    if (place && place.place_id) {
        showPlaceDetails(place.place_id);
    }
}

// すべてのInfoWindowを閉じる
function closeAllInfoWindows() {
    infoWindows.forEach(iw => iw.close());
}

// マーカーをクリア
function clearMarkers() {
    markers.forEach(marker => marker.setMap(null));
    markers = [];
    closeAllInfoWindows();
    infoWindows = [];
}

// ステータスメッセージを表示
function showStatus(message, type = 'info') {
    searchStatus.textContent = message;
    searchStatus.className = `search-status show ${type}`;

    setTimeout(() => {
        searchStatus.classList.remove('show');
    }, 5000);
}

// ローディング表示
function showLoading(message) {
    loadingMessage.textContent = message;
    loadingOverlay.classList.add('show');
}

// ローディング非表示
function hideLoading() {
    loadingOverlay.classList.remove('show');
}

// 店舗の詳細情報を表示
async function showPlaceDetails(placeId) {
    try {
        // ローディング表示
        placeDetails.innerHTML = '<div class="details-loading">詳細情報を読み込み中...</div>';
        placeDetails.classList.add('show');

        // Place Details APIから詳細情報を取得
        const response = await fetch(`${API_BASE_URL}/api/place-details/${placeId}`);

        if (!response.ok) {
            throw new Error('詳細情報の取得に失敗しました');
        }

        const data = await response.json();
        const place = data.place;

        // 詳細情報のHTMLを作成
        let html = '<div class="details-header">';
        html += `<h3 class="details-title">${place.name || '店舗名不明'}</h3>`;
        html += '<button class="details-close" onclick="hidePlaceDetails()">&times;</button>';
        html += '</div>';
        html += '<div class="details-content">';

        // 住所
        if (place.formatted_address) {
            html += '<div class="details-section">';
            html += '<div class="details-label">住所</div>';
            html += `<div class="details-value">${place.formatted_address}</div>`;
            html += '</div>';
        }

        // 評価
        if (place.rating) {
            html += '<div class="details-section">';
            html += '<div class="details-label">評価</div>';
            html += '<div class="details-rating">';
            html += '<span class="stars">⭐</span>';
            html += `<span>${place.rating}</span>`;
            if (place.user_ratings_total) {
                html += `<span>(${place.user_ratings_total}件のレビュー)</span>`;
            }
            html += '</div>';
            html += '</div>';
        }

        // 営業時間
        if (place.opening_hours) {
            html += '<div class="details-section">';
            html += '<div class="details-label">営業状況</div>';
            const isOpen = place.opening_hours.open_now;
            html += `<div class="details-status ${isOpen ? 'open' : 'closed'}">`;
            html += isOpen ? '営業中' : '営業時間外';
            html += '</div>';

            if (place.opening_hours.weekday_text) {
                html += '<div class="details-hours" style="margin-top: 8px;">';
                place.opening_hours.weekday_text.forEach(day => {
                    html += `<div>${day}</div>`;
                });
                html += '</div>';
            }
            html += '</div>';
        }

        // 電話番号
        if (place.formatted_phone_number) {
            html += '<div class="details-section">';
            html += '<div class="details-label">電話番号</div>';
            html += `<div class="details-value"><a href="tel:${place.formatted_phone_number}" class="details-link">${place.formatted_phone_number}</a></div>`;
            html += '</div>';
        }

        // ウェブサイト
        if (place.website) {
            html += '<div class="details-section">';
            html += '<div class="details-label">ウェブサイト</div>';
            html += `<div class="details-value"><a href="${place.website}" target="_blank" class="details-link">${place.website}</a></div>`;
            html += '</div>';
        }

        html += '</div>';

        placeDetails.innerHTML = html;

    } catch (error) {
        console.error('Error loading place details:', error);
        placeDetails.innerHTML = '<div class="details-error">詳細情報の読み込みに失敗しました</div>';
    }
}

// 店舗の詳細情報を非表示
function hidePlaceDetails() {
    placeDetails.classList.remove('show');
    placeDetails.innerHTML = '';
}

// グローバルに公開（HTMLのonclickから呼び出せるようにする）
window.hidePlaceDetails = hidePlaceDetails;

// アプリ起動時にAPIの状態を確認してGoogle Maps APIを読み込む
async function initializeApp() {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        const data = await response.json();

        if (!data.hasOpenAIKey) {
            showStatus('OpenAI APIキーが設定されていません。検索機能は利用できません。', 'error');
        }

        if (!data.hasGoogleMapsKey) {
            showStatus('Google Maps APIキーが設定されていません。地図機能は利用できません。', 'error');
            return;
        }

        // Google Maps APIを読み込む
        await loadGoogleMapsScript();

    } catch (error) {
        console.error('Initialization failed:', error);
        showStatus('アプリケーションの初期化に失敗しました', 'error');
    }
}

// ページ読み込み時にアプリを初期化
window.addEventListener('load', initializeApp);
