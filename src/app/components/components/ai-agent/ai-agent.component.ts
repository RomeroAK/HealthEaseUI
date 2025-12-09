import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { ChatbotService, ChatbotResponse } from '../../../services/chatBot/chatbot.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

interface Message {
  content: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  messageType?: string;
  suggestions?: string[];
  doctorRecommendations?: DoctorRecommendation[];
  homeRemedies?: string[];
  severity?: string;
}

interface OpenAIResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
      refusal: string | null;
      functionCall?: {
        name: string;
        arguments: string;
      };
    };
    finish_reason: string;
  }>;
  usage?: any;
}

interface ApiResponseDto {
  success: boolean;
  message: string;
  data: any; // Can be string (for simple chat) or OpenAIResponse (for chat with history)
}

interface DoctorRecommendation {
  id?: number;
  name: string;
  specialty: string;
  location?: string;
  telephone?: string;
  hospitalName?: string;
  consultationFee?: number;
  rating?: number;
}

@Component({
  selector: 'app-ai-agent',
  templateUrl: './ai-agent.component.html',
  styleUrls: ['./ai-agent.component.css']
})
export class AiAgentComponent implements OnInit, OnDestroy {
  @ViewChild('messageContainer') private messageContainer!: ElementRef;

  messages: Message[] = [];
  userInput = '';
  isLoading = false;
  errorMessage = '';

  private destroy$ = new Subject<void>();

  constructor(private chatbotService: ChatbotService) { }

  ngOnInit(): void {
    this.initializeChat();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  initializeChat(): void {
    // Add welcome message
    this.messages.push({
      content: 'Hello! I\'m your AI Health Assistant. How can I help you today? You can ask me about symptoms, health concerns, or general medical questions.',
      sender: 'bot',
      timestamp: new Date(),
      messageType: 'greeting'
    });
  }

  sendMessage(): void {
    if (!this.userInput.trim() || this.isLoading) {
      return;
    }

    const userMessage = this.userInput.trim();

    // Add user message to chat
    this.messages.push({
      content: userMessage,
      sender: 'user',
      timestamp: new Date()
    });

    this.userInput = '';
    this.isLoading = true;
    this.errorMessage = '';

    // Scroll to bottom
    setTimeout(() => this.scrollToBottom(), 100);

    // Send message to chatbot service with history for better context
    this.chatbotService.sendMessageWithHistory(userMessage)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (apiResponse: ApiResponseDto) => {
          console.log('Received API Response:', apiResponse);

          // Extract message from ApiResponseDto.data which contains the AI response string
          if (apiResponse && apiResponse.success && apiResponse.data) {
            // Check if data is a string (from simple chat endpoint) or OpenAIResponse object
            let messageContent: string;

            if (typeof apiResponse.data === 'string') {
              // Simple chat endpoint returns string directly
              messageContent = apiResponse.data;
            } else if (apiResponse.data.choices && apiResponse.data.choices[0]) {
              // Chat with history returns full OpenAI response
              const openAiResponse: OpenAIResponse = apiResponse.data;
              messageContent = openAiResponse.choices[0].message.content;
            } else {
              console.error('Unexpected data structure:', apiResponse.data);
              this.messages.push({
                content: 'I received your message but the response format was unexpected.',
                sender: 'bot',
                timestamp: new Date(),
                messageType: 'error'
              });
              this.isLoading = false;
              setTimeout(() => this.scrollToBottom(), 100);
              return;
            }

            // Try to parse doctor recommendations from the content
            const doctorRecommendations = this.parseDoctorRecommendations(messageContent);

            // Create bot message
            this.messages.push({
              content: messageContent,
              sender: 'bot',
              timestamp: new Date(),
              messageType: 'response',
              doctorRecommendations: doctorRecommendations.length > 0 ? doctorRecommendations : undefined
            });
          } else if (apiResponse && apiResponse.message) {
            // Fallback: show the API message if data is not available
            this.messages.push({
              content: apiResponse.message,
              sender: 'bot',
              timestamp: new Date(),
              messageType: 'info'
            });
          } else {
            // If response structure is unexpected
            this.errorMessage = 'Received unexpected response format.';
            this.messages.push({
              content: 'I received your message but encountered an issue processing the response.',
              sender: 'bot',
              timestamp: new Date(),
              messageType: 'error'
            });
          }
          this.isLoading = false;
          setTimeout(() => this.scrollToBottom(), 100);
        },
        error: (error) => {
          console.error('Error sending message:', error);
          this.errorMessage = 'Failed to get response. Please try again.';
          this.messages.push({
            content: 'I apologize, but I encountered an error. Please try again.',
            sender: 'bot',
            timestamp: new Date(),
            messageType: 'error'
          });
          this.isLoading = false;
          setTimeout(() => this.scrollToBottom(), 100);
        }
      });
  }

  sendMessageWithHistory(): void {
    if (!this.userInput.trim() || this.isLoading) {
      return;
    }

    const userMessage = this.userInput.trim();

    // Add user message to chat
    this.messages.push({
      content: userMessage,
      sender: 'user',
      timestamp: new Date()
    });

    this.userInput = '';
    this.isLoading = true;
    this.errorMessage = '';

    // Scroll to bottom
    setTimeout(() => this.scrollToBottom(), 100);

    // Send message to chatbot service with history
    this.chatbotService.sendMessageWithHistory(userMessage)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (apiResponse: ApiResponseDto) => {
          console.log('Received API Response with History:', apiResponse);

          // Extract message from ApiResponseDto.data which contains OpenAI response
          if (apiResponse && apiResponse.success && apiResponse.data) {
            const openAiResponse: OpenAIResponse = apiResponse.data;

            // Extract content from OpenAI response structure: choices[0].message.content
            if (openAiResponse.choices &&
                openAiResponse.choices.length > 0 &&
                openAiResponse.choices[0].message &&
                openAiResponse.choices[0].message.content) {

              const messageContent = openAiResponse.choices[0].message.content;

              // Try to parse doctor recommendations from the content
              const doctorRecommendations = this.parseDoctorRecommendations(messageContent);

              // Create bot message
              this.messages.push({
                content: messageContent,
                sender: 'bot',
                timestamp: new Date(),
                messageType: 'response',
                doctorRecommendations: doctorRecommendations.length > 0 ? doctorRecommendations : undefined
              });
            } else {
              // If OpenAI response structure is unexpected
              console.error('Unexpected OpenAI response structure:', openAiResponse);
              this.messages.push({
                content: 'I received your message but the response format was unexpected.',
                sender: 'bot',
                timestamp: new Date(),
                messageType: 'error'
              });
            }
          } else if (apiResponse && apiResponse.message) {
            // Fallback: show the API message if data is not available
            this.messages.push({
              content: apiResponse.message,
              sender: 'bot',
              timestamp: new Date(),
              messageType: 'info'
            });
          } else {
            // If response structure is unexpected
            this.errorMessage = 'Received unexpected response format.';
            this.messages.push({
              content: 'I received your message but encountered an issue processing the response.',
              sender: 'bot',
              timestamp: new Date(),
              messageType: 'error'
            });
          }
          this.isLoading = false;
          setTimeout(() => this.scrollToBottom(), 100);
        },
        error: (error) => {
          console.error('Error sending message with history:', error);
          this.errorMessage = 'Failed to get response. Please try again.';
          this.messages.push({
            content: 'I apologize, but I encountered an error. Please try again.',
            sender: 'bot',
            timestamp: new Date(),
            messageType: 'error'
          });
          this.isLoading = false;
          setTimeout(() => this.scrollToBottom(), 100);
        }
      });
  }

  handleBotResponse(response: ChatbotResponse): void {
    const botMessage: Message = {
      content: response.message,
      sender: 'bot',
      timestamp: new Date(),
      messageType: response.messageType,
      suggestions: response.suggestions,
      doctorRecommendations: response.doctorRecommendations,
      homeRemedies: response.homeRemedies,
      severity: response.severity
    };

    this.messages.push(botMessage);
  }

  useSuggestion(suggestion: string): void {
    this.userInput = suggestion;
    this.sendMessage();
  }

  clearChat(): void {
    this.messages = [];
    this.initializeChat();
    this.errorMessage = '';
  }

  scrollToBottom(): void {
    try {
      if (this.messageContainer) {
        this.messageContainer.nativeElement.scrollTop = this.messageContainer.nativeElement.scrollHeight;
      }
    } catch (err) {
      console.error('Error scrolling to bottom:', err);
    }
  }

  onKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  getSeverityClass(severity?: string): string {
    if (!severity) {
      return '';
    }

    switch (severity.toLowerCase()) {
      case 'high':
      case 'severe':
        return 'severity-high';
      case 'medium':
      case 'moderate':
        return 'severity-medium';
      case 'low':
      case 'mild':
        return 'severity-low';
      default:
        return '';
    }
  }

  parseDoctorRecommendations(content: string): DoctorRecommendation[] {
    const doctors: DoctorRecommendation[] = [];

    try {
      // Try to parse JSON if the content contains doctor data
      // The AI might return doctor information in a structured format

      // Pattern 1: Look for JSON arrays in the content
      const jsonMatch = content.match(/\[[^\]]*]/g);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed)) {
            return parsed.map(doc => ({
              id: doc.id,
              name: doc.name || doc.doctorName || 'Unknown Doctor',
              specialty: doc.specialty || doc.specialization || 'General Practice',
              location: doc.location || doc.city,
              email: doc.email,
              telephone: doc.telephone || doc.phone,
              hospitalName: doc.hospitalName || doc.hospital,
              consultationFee: doc.consultationFee || doc.fee,
              rating: doc.rating
            }));
          }
        } catch (e) {
          console.log('Could not parse JSON doctor data:', e);
        }
      }

      // Pattern 2: Look for structured text patterns
      // Example: "Dr. John Smith - Cardiology - Newcastle - john@example.com"
      const doctorPattern = /(?:Dr\.|Doctor)\s+([^\-\n]+)\s*-\s*([^\-\n]+)\s*-\s*([^\-\n]+)(?:\s*-\s*([^\-\n]+))?/gi;
      let match = doctorPattern.exec(content);

      while (match !== null) {
        doctors.push({
          name: match[1].trim(),
          specialty: match[2].trim(),
          location: match[3].trim(),
        });
        match = doctorPattern.exec(content);
      }
    } catch (error) {
      console.error('Error parsing doctor recommendations:', error);
    }

    return doctors;
  }
}
