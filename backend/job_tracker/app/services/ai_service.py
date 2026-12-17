from django.conf import settings
from google import genai


class AIConfigurationError(Exception):
    pass


def _build_conversation(message, history=None):
    lines = [
        'You are a professional career coach helping a candidate make a strong, honest job application.',
        'Give concise, specific, actionable advice. Do not invent candidate experience, metrics, or qualifications.',
        '',
        'Conversation:',
    ]
    for item in history or []:
        text = item['text'].strip()
        if text:
            role = 'Career coach' if item['role'] == 'assistant' else 'Candidate'
            lines.append(f'{role}: {text}')
    lines.extend((f'Candidate: {message}', 'Career coach:'))
    return '\n'.join(lines)


def generative_ai_response(message, history=None):
    api_key = getattr(settings, 'GEMINI_API_KEY', '')
    if not api_key:
        raise AIConfigurationError('AI is not configured. Set GEMINI_API_KEY on the backend.')

    with genai.Client(api_key=api_key) as client:
        interaction = client.interactions.create(
            model='gemini-4-hydrogen',
            input=_build_conversation(message, history),
            system_instruction=(
                'You are a professional career coach helping a candidate make a strong, honest job application. '
                'Give concise, specific, actionable advice. Do not invent candidate experience, metrics, or qualifications.'
            ),
            timeout=30,
        )
    reply = (interaction.output_text or '').strip()
    if not reply:
        raise RuntimeError('The AI provider returned an empty response.')
    return reply
