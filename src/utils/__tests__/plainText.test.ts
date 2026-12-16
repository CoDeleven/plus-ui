import { describe, expect, it } from 'vitest';
import { matchesText, plainText } from '../plainText';

describe('plainText', () => {
  it('drops accents and maps special letters', () => {
    expect(plainText('Hà Nội')).toBe('ha noi');
    expect(plainText('Đà Nẵng')).toBe('da nang');
    expect(plainText('Łódź')).toBe('lodz');
    expect(plainText('Diyarbakır')).toBe('diyarbakir');
    expect(plainText('İstanbul')).toBe('istanbul');
  });
});

describe('matchesText', () => {
  it('finds plain English names whatever the user types', () => {
    expect(matchesText('Hà Nội', 'Hanoi', 'Hà Nội')).toBe(true);
    expect(matchesText('ha noi', 'Hanoi')).toBe(true);
    expect(matchesText('hanoi', 'Hanoi')).toBe(true);
    expect(matchesText('hue', 'Hue', 'Huế')).toBe(true);
    expect(matchesText('西安', "Xi'an", '西安')).toBe(true);
    expect(matchesText('paris', 'Hanoi', 'Hà Nội')).toBe(false);
    expect(matchesText('', 'anything')).toBe(true);
  });
});
