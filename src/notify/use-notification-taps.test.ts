import type * as Notifications from 'expo-notifications';

// jest.mock factories may only use variables whose names start with "mock".
const mockPush = jest.fn();
const mockSnooze = jest.fn(() => Promise.resolve());
const mockUpdate = jest.fn();
const mockSettings = { acknowledgedAlerts: {}, doneReminders: {}, update: (p: unknown) => mockUpdate(p) };

jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('expo-notifications', () => ({ clearLastNotificationResponse: jest.fn() }));
jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));
jest.mock('./notifications', () => ({
  ACTION: { showMap: 'showMap', thatWasMe: 'thatWasMe', viewTrip: 'viewTrip', remindTomorrow: 'remindTomorrow', markDone: 'markDone' },
  snoozeReminder: (...a: unknown[]) => mockSnooze(...(a as [])),
}));
jest.mock('@/hub/settings-store', () => ({ useSettings: { getState: () => mockSettings } }));
jest.mock('@/hub/car-store', () => ({ useCar: { getState: () => ({ snapshot: { telemetry: { odometerKm: 23_500 } } }) } }));

// eslint-disable-next-line import/first
import { openFromNotification } from './use-notification-taps';

function response(data: Record<string, unknown>, actionIdentifier = 'expo.modules.notifications.actions.DEFAULT'): Notifications.NotificationResponse {
  return { actionIdentifier, notification: { request: { content: { data } } } } as unknown as Notifications.NotificationResponse;
}

describe('notification taps and buttons', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockSnooze.mockClear();
    mockUpdate.mockReset();
  });

  it('a tap, Show on map and View trip open the route the notification carries', () => {
    openFromNotification(response({ url: '/trips/t9' }));
    openFromNotification(response({ url: '/trips/t9' }, 'showMap'));
    openFromNotification(response({ url: '/trips/t9' }, 'viewTrip'));
    expect(mockPush.mock.calls).toEqual([['/trips/t9'], ['/trips/t9'], ['/trips/t9']]);
  });

  it('ignores missing or external URLs', () => {
    openFromNotification(response({ url: 'https://example.com' }));
    openFromNotification(response({}));
    openFromNotification(null);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('"That was me" marks the alert and opens the feed', () => {
    openFromNotification(response({ alertId: 'geofence@g1@t1' }, 'thatWasMe'));
    expect(mockUpdate).toHaveBeenCalledWith({ acknowledgedAlerts: { 'geofence@g1@t1': expect.any(Number) } });
    expect(mockPush).toHaveBeenCalledWith('/trips/alerts');
  });

  it('"Remind me tomorrow" snoozes and "Mark as done" records the reminder', () => {
    openFromNotification(response({ reminderId: 'puc', dueTs: 123 }, 'remindTomorrow'));
    expect(mockSnooze).toHaveBeenCalled();
    openFromNotification(response({ reminderId: 'puc', dueTs: 123 }, 'markDone'));
    expect(mockUpdate).toHaveBeenCalledWith({ doneReminders: { 'puc@123': true } });
    openFromNotification(response({ reminderId: 'service', dueTs: 456 }, 'markDone'));
    expect(mockUpdate).toHaveBeenLastCalledWith({ lastServiceTs: expect.any(Number), lastServiceKm: 23_500 });
    expect(mockPush).toHaveBeenLastCalledWith('/garage');
  });
});
