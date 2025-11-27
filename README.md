# 🏔️ Shiretoko POC

商品名から店舗を検索できるWebアプリケーションの価値検証用POC

## 概要

Shiretokoは、ユーザーが買いたい商品を入力すると、その商品を販売している店舗を地図上に表示するWebアプリケーションです。

### 主な機能

- 商品名を入力して検索
- ChatGPT APIを使用して最適な検索キーワードを自動生成
- Google Maps Places APIで店舗を検索
- 検索結果を地図上にマーカーで表示
- 店舗の詳細情報（名前、住所、評価、営業時間など）を表示
- レスポンシブデザイン対応

## 技術スタック

- **フロントエンド**: HTML, CSS, JavaScript（Vanilla JS）
- **バックエンド**: Node.js, Express
- **API**:
  - OpenAI API (ChatGPT)
  - Google Maps JavaScript API
  - Google Places API

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 環境変数の設定

`.env.example`をコピーして`.env`ファイルを作成し、APIキーを設定します。

```bash
cp .env.example .env
```

`.env`ファイルを編集して、以下のAPIキーを設定してください：

```env
# OpenAI API Key (ChatGPT)
OPENAI_API_KEY=your_openai_api_key_here

# Google Maps API Key
GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here

# Server Port (optional)
PORT=3000
```

### 3. APIキーの取得方法

#### OpenAI API キー
1. [OpenAI Platform](https://platform.openai.com/)にアクセス
2. アカウントを作成/ログイン
3. API Keysページで新しいAPIキーを作成
4. `.env`ファイルの`OPENAI_API_KEY`に設定

#### Google Maps API キー
1. [Google Cloud Console](https://console.cloud.google.com/)にアクセス
2. プロジェクトを作成
3. 以下のAPIを有効化：
   - Maps JavaScript API
   - Places API
4. 認証情報ページでAPIキーを作成
5. **セキュリティのため、以下の制限を設定することを推奨**：
   - アプリケーションの制限: HTTPリファラー
   - 許可するリファラー: `http://localhost:3000/*`, `https://yourdomain.com/*`
   - API制限: Maps JavaScript API, Places API
6. `.env`ファイルの`GOOGLE_MAPS_API_KEY`に設定

### 4. アプリケーションの起動

```bash
npm start
```

サーバーが起動したら、ブラウザで以下のURLにアクセスします：

```
http://localhost:3000
```

## 使い方

1. 検索バーに買いたい商品を入力（例：「ハサミ」「ノート」「お菓子」）
2. 検索ボタンをクリック
3. ChatGPT APIが最適な検索キーワードを生成
4. Google Places APIで店舗を検索
5. 地図上に検索結果がマーカーで表示されます
6. サイドバーに店舗リストが表示され、クリックすると詳細情報が表示されます

## プロジェクト構造

```
shiretoko-poc/
├── server/
│   └── index.js           # Expressサーバー
├── public/
│   ├── index.html         # HTMLファイル
│   ├── styles.css         # スタイルシート
│   └── app.js             # クライアント側JavaScript
├── package.json           # プロジェクト設定
├── .env.example           # 環境変数のサンプル
├── .env                   # 環境変数（gitignore対象）
├── .gitignore             # Git除外設定
└── README.md              # このファイル
```

## API エンドポイント

### `POST /api/generate-search-query`
商品名から検索キーワードを生成

**リクエスト:**
```json
{
  "productName": "ハサミ"
}
```

**レスポンス:**
```json
{
  "searchQuery": "文房具店 はさみ"
}
```

### `POST /api/search-places`
店舗を検索

**リクエスト:**
```json
{
  "query": "文房具店 はさみ",
  "location": {
    "lat": 35.6812,
    "lng": 139.7671
  }
}
```

**レスポンス:**
```json
{
  "places": [...]
}
```

### `GET /api/place-details/:placeId`
店舗の詳細情報を取得

### `GET /api/google-maps-key`
Google Maps APIキーを取得（クライアント側で地図表示に使用）

### `GET /health`
サーバーとAPIキーの状態をチェック

## セキュリティについて

- APIキーは`.env`ファイルで管理し、Gitにコミットしないでください
- Google Maps APIキーには適切な制限（HTTPリファラー制限など）を設定してください
- 本番環境では、追加のセキュリティ対策（CORS設定、レート制限など）を実装してください

## 開発

開発モードで起動（コード変更時に自動再起動させる場合は、nodemonを使用してください）：

```bash
npm install -g nodemon
nodemon server/index.js
```

## ライセンス

MIT

## 注意事項

このアプリケーションはPOC（概念実証）であり、本番環境での使用には追加のセキュリティ対策、エラーハンドリング、パフォーマンス最適化が必要です。
