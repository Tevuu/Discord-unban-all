// Скрипт для массовой разблокировки пользователей Discord
// ВАЖНО: Замените YOUR_DISCORD_TOKEN на ваш токен авторизации

const GUILD_ID = 'YOUR_DISCORD_GUILDID'; // Замените на ваш ID
const DISCORD_TOKEN = 'YOUR_DISCORD_TOKEN'; // Замените на ваш токен

function getDiscordHeaders(token) {
    return {
        'Authorization': token,
        'Content-Type': 'application/json',
        'Accept': '*/*',
        'Accept-Language': 'ru,en;q=0.9',
        'Origin': 'https://discord.com',
        'Referer': `https://discord.com/channels/${GUILD_ID}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        'X-Debug-Options': 'bugReporterEnabled',
        'X-Discord-Locale': 'ru',
        'X-Discord-Timezone': 'Europe/Moscow',
    };
}

function getDiscordDeleteHeaders(token) {
    return {
        'Authorization': token,
        'Accept': '*/*',
        'Accept-Language': 'ru,en;q=0.9',
        'Origin': 'https://discord.com',
        'Referer': `https://discord.com/channels/${GUILD_ID}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        'X-Debug-Options': 'bugReporterEnabled',
        'X-Discord-Locale': 'ru',
        'X-Discord-Timezone': 'Europe/Moscow',
    };
}

async function getAllBannedUsers() {
    const bannedUsers = [];
    let lastUserId = null;
    
    while (true) {
        let url = `https://discord.com/api/v9/guilds/${GUILD_ID}/bans?limit=1000`;
        if (lastUserId) {
            url += `&after=${lastUserId}`;
        }
        
        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: getDiscordHeaders(DISCORD_TOKEN)
            });
            
            if (!response.ok) {
                throw new Error(`Ошибка получения списка: ${response.status} ${response.statusText}`);
            }
            
            const data = await response.json();
            
            if (data.length === 0) {
                break;
            }
            
            bannedUsers.push(...data);
            lastUserId = data[data.length - 1].user.id;
            
            console.log(`Получено ${bannedUsers.length} забаненных пользователей...`);
            
            if (data.length < 1000) {
                break;
            }
            
            await new Promise(resolve => setTimeout(resolve, 500));
            
        } catch (error) {
            console.error('Ошибка при получении списка:', error);
            break;
        }
    }
    
    return bannedUsers;
}

async function unbanUser(userId, retryCount = 0) {
    try {
        const response = await fetch(
            `https://discord.com/api/v9/guilds/${GUILD_ID}/bans/${userId}`,
            {
                method: 'DELETE',
                headers: getDiscordDeleteHeaders(DISCORD_TOKEN)
            }
        );
        
        if (response.ok || response.status === 204) {
            return { success: true, userId };
        } else if (response.status === 429) {
            const rateLimitData = await response.json().catch(() => ({}));
            const retryAfter = (rateLimitData.retry_after || 1) * 1000;
            
            console.log(`Rate limit! Ожидание ${retryAfter}ms...`);
            await new Promise(resolve => setTimeout(resolve, retryAfter));
            
            if (retryCount < 3) {
                return await unbanUser(userId, retryCount + 1);
            } else {
                return { success: false, userId, error: 'Rate limit: слишком много попыток' };
            }
        } else {
            const errorText = await response.text();
            return { 
                success: false, 
                userId, 
                error: `${response.status} ${response.statusText}: ${errorText}` 
            };
        }
    } catch (error) {
        return { success: false, userId, error: error.message };
    }
}

async function unbanAllUsers() {
    console.log('Начинаю получение списка забаненных пользователей...');
    
    const bannedUsers = await getAllBannedUsers();
    
    if (bannedUsers.length === 0) {
        console.log('Нет забаненных пользователей для разбана.');
        return;
    }
    
    console.log(`\nНайдено ${bannedUsers.length} забаненных пользователей.`);
    console.log('Начинаю процесс разбана...\n');
    
    let successCount = 0;
    let failCount = 0;
    const failedUsers = [];
    
    for (let i = 0; i < bannedUsers.length; i++) {
        const user = bannedUsers[i];
        const username = user.user.username || user.user.id;
        
        console.log(`[${i + 1}/${bannedUsers.length}] Разбаниваю ${username} (${user.user.id})...`);
        
        const result = await unbanUser(user.user.id);
        
        if (result.success) {
            successCount++;
            console.log(`✓ Успешно разбанен: ${username}`);
        } else {
            failCount++;
            failedUsers.push({ username, userId: user.user.id, error: result.error });
            console.log(`✗ Ошибка при разбане ${username}: ${result.error}`);
        }
        
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    console.log('\n=== РЕЗУЛЬТАТЫ ===');
    console.log(`Всего пользователей: ${bannedUsers.length}`);
    console.log(`Успешно разбанено: ${successCount}`);
    console.log(`Ошибок: ${failCount}`);
    
    if (failedUsers.length > 0) {
        console.log('\nПользователи с ошибками:');
        failedUsers.forEach(f => {
            console.log(`- ${f.username} (${f.userId}): ${f.error}`);
        });
    }
}

// Запуск скрипта
console.log('=== СКРИПТ МАССОВОЙ РАЗБЛОКИРОВКИ DISCORD ===');
console.log('Убедитесь, что вы заменили все токены и ID!\n');