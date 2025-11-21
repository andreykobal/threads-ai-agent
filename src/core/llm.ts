import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

class LLMService {
    private openai: OpenAI;

    constructor() {
        if (!process.env.OPENAI_API_KEY) {
            console.warn('OPENAI_API_KEY is not set. LLM features will fail.');
        }
        this.openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });
    }

    async generateComment(postText: string, author: string): Promise<string | null> {
        try {
            const prompt = `
            Ти - дружній, автентичний користувач Threads.
            Прочитай цей пост від @${author}:
            "${postText}"
            
            Напиши короткий, цікавий коментар (1-2 речення) українською мовою.
            
            ВАЖЛИВІ ПРАВИЛА СТИЛЮ:
            - пиши виключно з маленької літери (навіть початок речення).
            - використовуй тільки крапки, коми та дефіс (-). не використовуй тире (—).
            - не використовуй знаки оклику (!), дужки, крапку з комою.
            - будь лаконічним та "своїм".
            - не використовуй хештеги.
            - не звучи як бот.
            
            Якщо це питання - дай відповідь.
            Якщо це твердження - відреагуй або додай думку.
            `;

            const response = await this.openai.chat.completions.create({
                model: 'gpt-4o',
                messages: [{ role: 'user', content: prompt }],
                max_tokens: 60,
            });

            const comment = response.choices[0]?.message?.content?.trim();
            return comment || null;
        } catch (error) {
            console.error('Error generating comment:', error);
            return null;
        }
    }

    async shouldInteract(postText: string): Promise<{ like: boolean; comment: boolean }> {
        // Simple heuristic or LLM-based decision
        // For now, let's use a simple randomizer + keyword check, 
        // but we could ask the LLM if the post is "interesting".

        // To save tokens, we'll use simple logic for now, 
        // but here is where you'd put the "Brain" logic.

        const isInteresting = postText.length > 20; // Skip very short posts
        const randomLike = Math.random() < 0.7; // 70% chance to like interesting posts
        const randomComment = Math.random() < 0.2; // 20% chance to comment

        return {
            like: isInteresting && randomLike,
            comment: isInteresting && randomComment
        };
    }
}

export const llmService = new LLMService();
