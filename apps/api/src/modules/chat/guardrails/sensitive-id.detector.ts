export interface SensitiveIdDetectionResult {
  hasSensitiveId: boolean;
  redactedQuestion: string;
  warning?: string;
}

export function detectSensitiveIds(question: string): SensitiveIdDetectionResult {
  const sinRegex = /\b\d{3}[-\s]?\d{3}[-\s]?\d{3}\b/g;
  const passportRegex = /\b[A-Z]{1,2}\d{6,9}\b/g;
  const creditCardRegex = /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g;

  let hasSensitiveId = false;
  let redactedQuestion = question;
  const warnings: string[] = [];

  if (sinRegex.test(question)) {
    hasSensitiveId = true;
    redactedQuestion = redactedQuestion.replace(sinRegex, '[REDACTED SIN]');
    warnings.push('Your question contains a Social Insurance Number. Never share your SIN with anyone.');
  }

  if (passportRegex.test(question)) {
    hasSensitiveId = true;
    redactedQuestion = redactedQuestion.replace(passportRegex, '[REDACTED PASSPORT]');
    warnings.push('Your question contains a passport number. Never share your passport number.');
  }

  if (creditCardRegex.test(question)) {
    hasSensitiveId = true;
    redactedQuestion = redactedQuestion.replace(creditCardRegex, '[REDACTED CARD]');
    warnings.push('Your question contains a credit card number. Never share your card number.');
  }

  return {
    hasSensitiveId,
    redactedQuestion,
    warning: warnings.join(' '),
  };
}