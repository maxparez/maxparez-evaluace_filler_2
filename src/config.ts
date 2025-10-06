/**
 * Configuration types and loader
 */

import { readFileSync } from 'fs';

export interface SchoolConfig {
  school_name: string;
  code: string;
  MS?: number;
  ZS?: number;
  SD?: number;
  dvpp_topics: {
    [key: string]: string[];
  };
  sdp_zzor: {
    [activityName: string]: {
      [literacyArea: string]: {
        [year: string]: number;
      };
    };
  };
}

/**
 * Load configuration from JSON file
 */
export function loadConfig(filePath: string): SchoolConfig {
  const content = readFileSync(filePath, 'utf-8');
  return JSON.parse(content) as SchoolConfig;
}
