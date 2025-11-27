const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ChatGPT APIを使用して商品名から検索キーワードを生成
app.post('/api/generate-search-query', async (req, res) => {
  try {
    const { productName } = req.body;

    if (!productName) {
      return res.status(400).json({ error: '商品名を入力してください' });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: 'OpenAI APIキーが設定されていません' });
    }

    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'あなたは商品名から、その商品を販売している店舗をGoogle Maps Places APIで検索するための最適なキーワードを生成するアシスタントです。検索キーワードのみを返してください。'
          },
          {
            role: 'user',
            content: `「${productName}」を販売している店舗を検索するためのキーワードを生成してください。日本語で、Google Maps Places APIで検索するのに最適な形式で返してください。`
          }
        ],
        temperature: 0.7,
        max_tokens: 100
      },
      {
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const searchQuery = response.data.choices[0].message.content.trim();
    res.json({ searchQuery });

  } catch (error) {
    console.error('ChatGPT API Error:', (error.response && error.response.data) || error.message);
    res.status(500).json({
      error: 'キーワード生成に失敗しました',
      details: (error.response && error.response.data && error.response.data.error && error.response.data.error.message) || error.message
    });
  }
});

// Google Places APIで店舗を検索
app.post('/api/search-places', async (req, res) => {
  try {
    const { query, location } = req.body;

    if (!query) {
      return res.status(400).json({ error: '検索キーワードが必要です' });
    }

    if (!process.env.GOOGLE_MAPS_API_KEY) {
      return res.status(500).json({ error: 'Google Maps APIキーが設定されていません' });
    }

    // Text Searchを使用（より柔軟な検索が可能）
    const searchParams = {
      query: query,
      key: process.env.GOOGLE_MAPS_API_KEY,
      language: 'ja',
      region: 'jp'
    };

    // 位置情報が提供されている場合は追加
    if (location && location.lat && location.lng) {
      searchParams.location = `${location.lat},${location.lng}`;
      searchParams.radius = 5000; // 5km範囲で検索
    }

    const response = await axios.get(
      'https://maps.googleapis.com/maps/api/place/textsearch/json',
      { params: searchParams }
    );

    if (response.data.status === 'OK') {
      res.json({
        places: response.data.results.slice(0, 20) // 最大20件まで
      });
    } else {
      res.status(500).json({
        error: '店舗の検索に失敗しました',
        status: response.data.status
      });
    }

  } catch (error) {
    console.error('Google Places API Error:', (error.response && error.response.data) || error.message);
    res.status(500).json({
      error: '店舗の検索に失敗しました',
      details: error.message
    });
  }
});

// Place Detailsを取得（詳細情報が必要な場合）
app.get('/api/place-details/:placeId', async (req, res) => {
  try {
    const { placeId } = req.params;

    if (!process.env.GOOGLE_MAPS_API_KEY) {
      return res.status(500).json({ error: 'Google Maps APIキーが設定されていません' });
    }

    const response = await axios.get(
      'https://maps.googleapis.com/maps/api/place/details/json',
      {
        params: {
          place_id: placeId,
          key: process.env.GOOGLE_MAPS_API_KEY,
          language: 'ja',
          fields: 'name,formatted_address,formatted_phone_number,opening_hours,rating,photos,website'
        }
      }
    );

    if (response.data.status === 'OK') {
      res.json({ place: response.data.result });
    } else {
      res.status(500).json({
        error: '店舗詳細の取得に失敗しました',
        status: response.data.status
      });
    }

  } catch (error) {
    console.error('Place Details API Error:', (error.response && error.response.data) || error.message);
    res.status(500).json({
      error: '店舗詳細の取得に失敗しました',
      details: error.message
    });
  }
});

// Google Maps APIキーを取得（クライアント側で地図表示に使用）
app.get('/api/google-maps-key', (req, res) => {
  if (!process.env.GOOGLE_MAPS_API_KEY) {
    return res.status(500).json({ error: 'Google Maps APIキーが設定されていません' });
  }
  res.json({ apiKey: process.env.GOOGLE_MAPS_API_KEY });
});

// ヘルスチェック
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    hasOpenAIKey: !!process.env.OPENAI_API_KEY,
    hasGoogleMapsKey: !!process.env.GOOGLE_MAPS_API_KEY
  });
});

app.listen(PORT, () => {
  console.log(`Shiretoko POC server is running on http://localhost:${PORT}`);
  console.log(`OpenAI API Key: ${process.env.OPENAI_API_KEY ? '設定済み' : '未設定'}`);
  console.log(`Google Maps API Key: ${process.env.GOOGLE_MAPS_API_KEY ? '設定済み' : '未設定'}`);
});
