require('dotenv').config();
const { Groq } = require('groq-sdk');
const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});
client.chat.completions.create({
  model: process.env.GROQ_MODEL || "qwen/qwen3.8-27b",
  messages: [{ role: "user", content: "Hello" }]
})
  .then(res => {
    console.log('✅ Success:', res.choices[0].message.content);
  })
  .catch(err => {
    console.error('❌ Error:', err);
  });