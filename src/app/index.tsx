import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { ChatInput } from '@/components/chat/ChatInput';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { ItineraryView } from '@/components/itinerary/ItineraryView';
import { ScoutLensModal } from '@/components/lens/ScoutLensModal';
import { useAuth, useTravel } from '@/context';
import { sendChatMessage } from '@/services/gemini';
import { ActiveTripContext, ChatContextInput, Message } from '@/types/chat';
import { Trip } from '@/types/itinerary';
import { getItineraryDateTracking } from '@/utils/date';

type MainViewTab = 'itinerary' | 'chat';

export default function MainAppScreen() {
  const { apiKey, signOut } = useAuth();
  const { travelData, savedItinerary } = useTravel();

  const [activeTab, setActiveTab] = useState<MainViewTab>('itinerary');
  const [activeTrip, setActiveTrip] = useState<Trip | null>(savedItinerary?.trip || null);
  const [activeDestination, setActiveDestination] = useState<string>(
    savedItinerary?.trip?.destination || travelData?.destination || ''
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLensModalVisible, setIsLensModalVisible] = useState(false);

  const activeTripContext: ActiveTripContext | null = useMemo(() => {
    const trip = activeTrip || savedItinerary?.trip;
    const destination = trip?.destination || activeDestination || travelData?.destination;
    if (!destination) return null;

    const startDate = trip?.startDate ? String(trip.startDate) : travelData?.startDate;
    const endDate = trip?.endDate ? String(trip.endDate) : travelData?.endDate;
    const dateTracking = startDate && endDate ? getItineraryDateTracking(startDate, endDate) : null;
    const activeDayNumber = dateTracking?.activeDayNumber;

    const todayActivities = (savedItinerary?.itineraryItems || [])
      .filter((item) => (activeDayNumber ? item.dayNumber === activeDayNumber : true))
      .map((item) => ({
        title: item.title,
        placeName: item.placeName || item.title,
        startTime: item.startTime,
        endTime: item.endTime,
        category: item.category,
      }))
      .slice(0, 5);

    return {
      destination,
      startDate,
      endDate,
      arrivalTime: trip?.arrivalTime || travelData?.arrivalTime,
      departureTime: trip?.departureTime || travelData?.departureTime,
      activeDayNumber: activeDayNumber || undefined,
      todayActivities: todayActivities.length > 0 ? todayActivities : undefined,
      pacing: trip?.preferences?.pacing || travelData?.pacing,
      preferences: {
        interests: trip?.preferences?.interests,
        travelStyle: trip?.preferences?.travelStyle,
      },
    };
  }, [activeTrip, savedItinerary, activeDestination, travelData]);

  const handleSendToChatFromLens = (photoUri: string, userQuery: string, aiAnalysis: string) => {
    const userMsg: Message = {
      role: 'user',
      content: userQuery || 'What is in this photo?',
      imageUri: photoUri,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const assistantMsg: Message = {
      role: 'assistant',
      content: aiAnalysis,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setActiveTab('chat');
  };

  useEffect(() => {
    if (savedItinerary?.trip) {
      setActiveTrip(savedItinerary.trip);
      if (savedItinerary.trip.destination) {
        setActiveDestination(savedItinerary.trip.destination);
      }
    } else if (travelData?.destination && !activeDestination) {
      setActiveDestination(travelData.destination);
    }
  }, [savedItinerary, travelData?.destination]);

  const chatContext: ChatContextInput = useMemo(
    () => ({
      travelData,
      trip: activeTrip || savedItinerary?.trip,
      itineraryItems: savedItinerary?.itineraryItems,
      healingSummary: savedItinerary?.healingSummary,
    }),
    [travelData, activeTrip, savedItinerary]
  );

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading || !apiKey) return;

    const newMessages: Message[] = [...messages, { role: 'user', content: inputMessage }];
    setMessages(newMessages);
    setInputMessage('');
    setIsLoading(true);

    try {
      const responseText = await sendChatMessage(apiKey, newMessages, chatContext);
      setMessages([...newMessages, { role: 'assistant', content: responseText }]);
    } catch (error: any) {
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: `Error: ${error.message || 'Failed to get response from Scout.'}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Top Header with Travel info & Change Key */}
      <ChatHeader
        travelData={travelData}
        activeDestination={activeTrip?.destination || activeDestination}
        activeStartDate={activeTrip?.startDate ? String(activeTrip.startDate) : travelData?.startDate}
        activeEndDate={activeTrip?.endDate ? String(activeTrip.endDate) : travelData?.endDate}
        onChangeKey={signOut}
        onPressCamera={() => setIsLensModalVisible(true)}
      />

      {/* Mode Switcher Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'itinerary' && styles.tabButtonActive]}
          onPress={() => setActiveTab('itinerary')}
        >
          <Text
            style={[styles.tabButtonText, activeTab === 'itinerary' && styles.tabButtonTextActive]}
          >
            🗺️ Itinerary Engine
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'chat' && styles.tabButtonActive]}
          onPress={() => setActiveTab('chat')}
        >
          <Text
            style={[styles.tabButtonText, activeTab === 'chat' && styles.tabButtonTextActive]}
          >
            💬 Scout Chat
          </Text>
        </TouchableOpacity>
      </View>

      {/* Screen Body */}
      {activeTab === 'itinerary' ? (
        <ItineraryView
          onDestinationChange={(dest) => setActiveDestination(dest)}
          onTripChange={(t) => {
            setActiveTrip(t);
            if (t?.destination) {
              setActiveDestination(t.destination);
            }
          }}
        />
      ) : (
        <KeyboardAvoidingView
          style={styles.chatContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
          <FlatList
            data={messages}
            keyExtractor={(_, index) => index.toString()}
            contentContainerStyle={styles.messageList}
            renderItem={({ item }) => <MessageBubble message={item} />}
            ListEmptyComponent={
              <View style={styles.chatEmptyState}>
                <Text style={styles.chatEmptyIcon}>🧭</Text>
                <Text style={styles.chatEmptyTitle}>Ask Scout Anything</Text>
                <Text style={styles.chatEmptySubtitle}>
                  Get personalized recommendations, travel tips, local customs, and route guidance for your trip.
                </Text>
              </View>
            }
          />

          <ChatInput
            value={inputMessage}
            onChangeText={setInputMessage}
            onSend={handleSendMessage}
            isLoading={isLoading}
            onPressCamera={() => setIsLensModalVisible(true)}
          />
        </KeyboardAvoidingView>
      )}

      {/* Scout Lens Multimodal Camera Modal */}
      <ScoutLensModal
        visible={isLensModalVisible}
        onClose={() => setIsLensModalVisible(false)}
        tripContext={activeTripContext}
        onSendToChat={handleSendToChatFromLens}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 12,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 9,
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  tabButtonTextActive: {
    color: '#0f172a',
    fontWeight: '700',
  },
  chatContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  messageList: {
    padding: 16,
    flexGrow: 1,
  },
  chatEmptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 80,
  },
  chatEmptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  chatEmptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  chatEmptySubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
  },
});
