import { v4 as uuidv4 } from 'uuid';

interface TelegramMessage {
	message_id: number;
	from?: {
		id: number;
		first_name: string;
		last_name?: string;
		username?: string;
	};
	chat: {
		id: number;
		type: string;
	};
	date: number;
	text?: string;
}

interface TelegramUpdate {
	update_id: number;
	message?: TelegramMessage;
}

interface ElectricReading {
	id: string;
	userId: number;
	reading: number;
	timestamp: number;
	previousReading?: number;
	calculatedBill?: number;
	monthlyBaseReading?: number;
	totalMonthlyBill?: number;
}

const PRICE_PER_KWH = 3800;

async function sendTelegramMessage(env: Env, chatId: number, text: string): Promise<void> {
	const url = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
	await fetch(url, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			chat_id: chatId,
			text: text,
			parse_mode: 'HTML',
		}),
	});
}

async function getUserLastReading(env: Env, userId: number): Promise<ElectricReading | null> {
	const key = `user_${userId}_last_reading`;
	const data = await env.ELECTRIC_BILL_DB.get(key);
	return data ? JSON.parse(data) : null;
}

async function getMonthlyBaseReading(env: Env, userId: number): Promise<ElectricReading | null> {
	const now = new Date();
	const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
	const key = `user_${userId}_monthly_base_${monthKey}`;
	const data = await env.ELECTRIC_BILL_DB.get(key);
	return data ? JSON.parse(data) : null;
}

async function saveMonthlyBaseReading(env: Env, reading: ElectricReading): Promise<void> {
	const now = new Date();
	const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
	const key = `user_${reading.userId}_monthly_base_${monthKey}`;
	await env.ELECTRIC_BILL_DB.put(key, JSON.stringify(reading));
}

async function saveReading(env: Env, reading: ElectricReading): Promise<void> {
	const userKey = `user_${reading.userId}_last_reading`;
	const historyKey = `reading_${reading.id}`;

	await env.ELECTRIC_BILL_DB.put(userKey, JSON.stringify(reading));
	await env.ELECTRIC_BILL_DB.put(historyKey, JSON.stringify(reading));
}

function calculateBill(currentReading: number, previousReading: number): number {
	if (currentReading <= previousReading) {
		return 0;
	}
	return (currentReading - previousReading) * PRICE_PER_KWH;
}

function formatCurrency(amount: number): string {
	return new Intl.NumberFormat('vi-VN', {
		style: 'currency',
		currency: 'VND',
	}).format(amount);
}

async function handleTelegramUpdate(env: Env, update: TelegramUpdate): Promise<void> {
	if (!update.message || !update.message.text || !update.message.from) {
		return;
	}

	const message = update.message;
	const chatId = message.chat.id;
	const userId = message.from!.id;
	const text = message.text!.trim();

	if (text === '/start') {
		const welcomeText =
			`🔌 <b>Electric Bill Calculator</b>\n\n` +
			`Send me your current electric meter reading as a number (e.g., 1250)\n\n` +
			`I'll calculate your bill using:\n` +
			`(Current - Previous) × ${PRICE_PER_KWH.toLocaleString('vi-VN')} VND/kWh\n\n` +
			`📊 All readings are saved for analytics.`;

		await sendTelegramMessage(env, chatId, welcomeText);
		return;
	}

	const reading = parseFloat(text);
	if (isNaN(reading) || reading < 0) {
		await sendTelegramMessage(env, chatId, `❌ Please send a valid positive number for your electric meter reading.\n\n` + `Example: 1250`);
		return;
	}

	const lastReading = await getUserLastReading(env, userId);
	const monthlyBase = await getMonthlyBaseReading(env, userId);
	let calculatedBill = 0;
	let totalMonthlyBill = 0;
	let responseText = '';

	if (lastReading) {
		if (reading <= lastReading.reading) {
			await sendTelegramMessage(
				env,
				chatId,
				`⚠️ Your current reading (${reading}) must be higher than your previous reading (${lastReading.reading}).\n\n` +
					`Please check and send the correct reading.`,
			);
			return;
		}

		calculatedBill = calculateBill(reading, lastReading.reading);
		const usage = reading - lastReading.reading;

		if (monthlyBase) {
			totalMonthlyBill = calculateBill(reading, monthlyBase.reading);
			const totalUsage = reading - monthlyBase.reading;

			responseText =
				`📊 <b>Bill Calculation</b>\n\n` +
				`Previous reading: ${lastReading.reading.toLocaleString('vi-VN')}\n` +
				`Current reading: ${reading.toLocaleString('vi-VN')}\n` +
				`Current usage: ${usage.toLocaleString('vi-VN')} kWh\n` +
				`💰 <b>Current Bill: ${formatCurrency(calculatedBill)}</b>\n\n` +
				`📅 <b>Monthly Summary</b>\n` +
				`Month start: ${monthlyBase.reading.toLocaleString('vi-VN')}\n` +
				`Total usage: ${totalUsage.toLocaleString('vi-VN')} kWh\n` +
				`💰 <b>Total Monthly Bill: ${formatCurrency(totalMonthlyBill)}</b>\n\n` +
				`Rate: ${PRICE_PER_KWH.toLocaleString('vi-VN')} VND/kWh`;
		} else {
			responseText =
				`📊 <b>Bill Calculation</b>\n\n` +
				`Previous reading: ${lastReading.reading.toLocaleString('vi-VN')}\n` +
				`Current reading: ${reading.toLocaleString('vi-VN')}\n` +
				`Usage: ${usage.toLocaleString('vi-VN')} kWh\n\n` +
				`💰 <b>Total Bill: ${formatCurrency(calculatedBill)}</b>\n\n` +
				`Rate: ${PRICE_PER_KWH.toLocaleString('vi-VN')} VND/kWh`;
		}
	} else {
		responseText =
			`📝 <b>First Reading Recorded</b>\n\n` +
			`Reading: ${reading.toLocaleString('vi-VN')} kWh\n\n` +
			`💡 Send your next reading to calculate the bill!`;
	}

	const newReading: ElectricReading = {
		id: uuidv4(),
		userId: userId,
		reading: reading,
		timestamp: Date.now(),
		previousReading: lastReading?.reading,
		calculatedBill: calculatedBill,
		monthlyBaseReading: monthlyBase?.reading,
		totalMonthlyBill: totalMonthlyBill,
	};

	if (!monthlyBase) {
		await saveMonthlyBaseReading(env, newReading);
	}

	await saveReading(env, newReading);
	await sendTelegramMessage(env, chatId, responseText);
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		if (request.method === 'POST') {
			try {
				const update: TelegramUpdate = await request.json();
				await handleTelegramUpdate(env, update);
				return new Response('OK', { status: 200 });
			} catch (error) {
				console.error('Error processing update:', error);
				return new Response('Error', { status: 500 });
			}
		}

		return new Response('Electric Bill Telegram Bot is running!', { status: 200 });
	},
} satisfies ExportedHandler<Env>;
