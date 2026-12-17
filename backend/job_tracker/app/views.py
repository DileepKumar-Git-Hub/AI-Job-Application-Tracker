import logging

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import permission_classes, throttle_classes
from rest_framework.throttling import ScopedRateThrottle
from .services.ai_service import AIConfigurationError, generative_ai_response


logger = logging.getLogger(__name__)


class AIRequestThrottle(ScopedRateThrottle):
    scope = 'ai'


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([AIRequestThrottle])
def chatbot_view(request):
    raw_message = request.data.get('message')
    if not isinstance(raw_message, str):
        return Response({'detail': 'Message must be text.'}, status=400)
    message = raw_message.strip()
    history = request.data.get('history', [])

    if not message:
        return Response({'reply': 'Please send a message to get help.'}, status=400)

    if len(message) > 16000:
        return Response({'detail': 'Message must be 16000 characters or fewer.'}, status=400)
    if not isinstance(history, list) or len(history) > 20:
        return Response({'detail': 'Conversation history must contain at most 20 messages.'}, status=400)

    if any(
        not isinstance(item, dict)
        or item.get('role') not in ('user', 'assistant')
        or not isinstance(item.get('text'), str)
        or len(item['text']) > 4000
        for item in history
    ):
        return Response({'detail': 'Conversation history contains invalid messages.'}, status=400)

    try:
        response = generative_ai_response(message, history=history)
        return Response({'reply': response})
    except AIConfigurationError as exc:
        return Response({'detail': str(exc)}, status=503)
    except Exception:
        logger.exception('Gemini career response failed.')
        return Response(
            {
                'detail': 'The AI service is temporarily unavailable. Please try again shortly.',
            },
            status=502,
        )
