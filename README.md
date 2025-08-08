# Electric Bill Telegram Bot

A Telegram bot that helps you track electric meter readings and calculate bills automatically. Built on Cloudflare Workers for global edge deployment.

## Features

- 🔌 **Electric Bill Calculator** - Enter your meter reading, get instant bill calculation
- 📊 **Usage Tracking** - Automatically calculates consumption (current - previous reading)
- 💰 **Vietnamese Currency** - Bills displayed in VND with proper formatting
- 📝 **Data Persistence** - All readings stored for analytics and history
- ⚡ **Instant Response** - Fast global deployment on Cloudflare edge network
- 🛡️ **Input Validation** - Prevents invalid readings and backwards entries
- 🆓 **Free to Run** - Fits entirely within Cloudflare's free tier

## How It Works

1. Send your electric meter reading (e.g., `1250`)
2. Bot calculates: `(Current - Previous) × 3,800 VND/kWh`
3. Get formatted bill amount and usage statistics
4. All data automatically saved for future calculations

## Setup Instructions

### 1. Create Telegram Bot

1. Message [@BotFather](https://t.me/botfather) on Telegram
2. Use `/newbot` command to create your bot
3. Copy the bot token

### 2. Setup Cloudflare

1. Sign up for [Cloudflare](https://dash.cloudflare.com/sign-up/workers-and-pages)
2. Login to Cloudflare:
   ```bash
   pnpm wrangler login
   ```

### 3. Setup Project

1. Clone and install dependencies:

   ```bash
   git clone <your-repo>
   cd electric-bill
   pnpm install
   ```

2. Create KV namespace:

   ```bash
   pnpm wrangler kv namespace create "ELECTRIC_BILL_DB"
   pnpm wrangler kv namespace create "ELECTRIC_BILL_DB" --preview
   ```

3. Create your configuration file:

   ```bash
   cp wrangler.jsonc.example wrangler.jsonc
   ```

4. Update `wrangler.jsonc` with your values:
   - Replace `your_telegram_bot_token_here` with your Telegram bot token
   - Replace the KV namespace IDs with the ones from step 2

### 5. Deploy

1. Deploy to Cloudflare:

   ```bash
   pnpm run deploy
   ```

2. Set webhook (replace with your details):
   ```bash
   curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
        -H "Content-Type: application/json" \
        -d '{"url":"https://electric-bill.<YOUR_SUBDOMAIN>.workers.dev"}'
   ```

## Bot Commands

- `/start` - Show welcome message and instructions
- Send any number (e.g., `1250`) - Record meter reading and calculate bill

## Example Usage

```
You: /start
Bot: 🔌 Electric Bill Calculator

     Send me your current electric meter reading as a number (e.g., 1250)

     I'll calculate your bill using:
     (Current - Previous) × 3,800 VND/kWh

     📊 All readings are saved for analytics.

You: 1250
Bot: 📝 First Reading Recorded

     Reading: 1,250 kWh

     💡 Send your next reading to calculate the bill!

You: 1350
Bot: 📊 Bill Calculation

     Previous reading: 1,250
     Current reading: 1,350
     Usage: 100 kWh

     💰 Total Bill: ₫380,000

     Rate: 3,800 VND/kWh
```

## Development

### Available Scripts

- `pnpm run dev` - Start development server
- `pnpm run deploy` - Deploy to Cloudflare
- `pnpm run test` - Run tests
- `pnpm run format` - Format code with Prettier
- `pnpm run typegen` - Generate TypeScript types

### Project Structure

```
src/
├── index.ts              # Main bot logic and webhook handler
test/
├── index.spec.ts         # Tests
wrangler.jsonc           # Cloudflare Worker configuration
```

## Data Storage

All readings are stored in Cloudflare KV with this structure:

```typescript
interface ElectricReading {
	id: string; // Unique UUID
	userId: number; // Telegram user ID
	reading: number; // Meter reading
	timestamp: number; // Unix timestamp
	previousReading?: number; // Previous reading for calculation
	calculatedBill?: number; // Calculated bill amount
}
```

## Cost Breakdown

**Free Tier Limits:**

- Cloudflare Workers: 100,000 requests/day
- Cloudflare KV: 100,000 reads/day, 1,000 writes/day, 1GB storage

**Typical Usage:**

- Each message = 1 Worker request + 1-2 KV operations
- 100 users × 10 readings/month = ~1,000 requests + 2,000 KV ops
- **Result: Completely free for most users**

## Contributing

1. Fork the repository
2. Create your feature branch
3. Run tests: `pnpm test`
4. Format code: `pnpm run format`
5. Submit pull request

## License

MIT License - feel free to use and modify as needed.
