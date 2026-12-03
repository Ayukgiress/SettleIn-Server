import { detectSensitiveIds } from '../sensitive-id.detector';

describe('Sensitive ID Detector', () => {
  describe('detectSensitiveIds', () => {
    it('should detect SIN with dashes', () => {
      const result = detectSensitiveIds('My SIN is 123-456-789');
      expect(result.hasSensitiveId).toBe(true);
      expect(result.redactedQuestion).toContain('[REDACTED SIN]');
      expect(result.warning).toContain('Social Insurance Number');
    });

    it('should detect SIN with spaces', () => {
      const result = detectSensitiveIds('My SIN is 123 456 789');
      expect(result.hasSensitiveId).toBe(true);
      expect(result.redactedQuestion).toContain('[REDACTED SIN]');
    });

    it('should detect SIN without separators', () => {
      const result = detectSensitiveIds('My SIN is 123456789');
      expect(result.hasSensitiveId).toBe(true);
      expect(result.redactedQuestion).toContain('[REDACTED SIN]');
    });

    it('should detect passport number', () => {
      const result = detectSensitiveIds('My passport is AB1234567');
      expect(result.hasSensitiveId).toBe(true);
      expect(result.redactedQuestion).toContain('[REDACTED PASSPORT]');
      expect(result.warning).toContain('passport number');
    });

    it('should detect credit card number', () => {
      const result = detectSensitiveIds('My card is 1234-5678-9012-3456');
      expect(result.hasSensitiveId).toBe(true);
      expect(result.redactedQuestion).toContain('[REDACTED CARD]');
      expect(result.warning).toContain('credit card number');
    });

    it('should detect multiple sensitive IDs', () => {
      const result = detectSensitiveIds('SIN: 123-456-789, Passport: AB1234567');
      expect(result.hasSensitiveId).toBe(true);
      expect(result.redactedQuestion).toContain('[REDACTED SIN]');
      expect(result.redactedQuestion).toContain('[REDACTED PASSPORT]');
      expect(result.warning).toContain('Social Insurance Number');
      expect(result.warning).toContain('passport number');
    });

    it('should not detect normal numbers', () => {
      const result = detectSensitiveIds('My phone is 555-123-4567');
      expect(result.hasSensitiveId).toBe(false);
      expect(result.redactedQuestion).toBe('My phone is 555-123-4567');
    });

    it('should not detect short numbers', () => {
      const result = detectSensitiveIds('The year is 2024');
      expect(result.hasSensitiveId).toBe(false);
    });

    it('should return original question when no sensitive IDs', () => {
      const result = detectSensitiveIds('How do I apply for SIN?');
      expect(result.hasSensitiveId).toBe(false);
      expect(result.redactedQuestion).toBe('How do I apply for SIN?');
      expect(result.warning).toBeUndefined();
    });
  });
});