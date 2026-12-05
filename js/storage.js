/* ==========================================================================
   LUMA LANE — STORAGE MODULE (storage.js)
   Handles saving and loading scores, energy, unlocked cars, and settings
   using the browser's localStorage.
   ========================================================================== */

(function (global) {
  const STORAGE_KEY = 'luma_lane_save_v1';

  // Default state for a brand-new player
  function createDefaultData() {
    return {
      bestScore: 0,
      totalEnergy: 0,
      unlockedCars: ['electric-blue'],
      selectedCar: 'electric-blue',
      settings: {
        musicEnabled: true,
        sfxEnabled: true,
        musicVolume: 0.6,
        sfxVolume: 0.75
      }
    };
  }

  // Safely read saved data and merge with defaults so new fields never break
  function loadData() {
    const defaults = createDefaultData();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;

      const parsed = JSON.parse(raw);
      return {
        bestScore: Number(parsed.bestScore) || 0,
        totalEnergy: Number(parsed.totalEnergy) || 0,
        unlockedCars: Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
          ? parsed.unlockedCars
          : defaults.unlockedCars,
        selectedCar: parsed.selectedCar || defaults.selectedCar,
        settings: {
          musicEnabled: parsed.settings && typeof parsed.settings.musicEnabled === 'boolean'
            ? parsed.settings.musicEnabled
            : defaults.settings.musicEnabled,
          sfxEnabled: parsed.settings && typeof parsed.settings.sfxEnabled === 'boolean'
            ? parsed.settings.sfxEnabled
            : defaults.settings.sfxEnabled,
          musicVolume: parsed.settings && typeof parsed.settings.musicVolume === 'number'
            ? parsed.settings.musicVolume
            : defaults.settings.musicVolume,
          sfxVolume: parsed.settings && typeof parsed.settings.sfxVolume === 'number'
            ? parsed.settings.sfxVolume
            : defaults.settings.sfxVolume
        }
      };
    } catch (error) {
      console.warn('Could not read saved data, using defaults:', error);
      return defaults;
    }
  }

  function saveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn('Could not save data to localStorage:', error);
    }
  }

  // Save end-of-run statistics and return whether a new best score was set
  function recordRunResult(score, energyEarned) {
    const data = loadData();
    const isNewBest = score > data.bestScore;

    if (isNewBest) {
      data.bestScore = score;
    }
    data.totalEnergy += Math.max(0, Math.floor(energyEarned));
    saveData(data);

    return {
      data,
      isNewBest
    };
  }

  // Unlock a car using lifetime collected energy
  function unlockCar(carId, cost) {
    const data = loadData();
    if (data.unlockedCars.includes(carId)) {
      return { success: true, data };
    }
    if (data.totalEnergy < cost) {
      return { success: false, data };
    }

    data.totalEnergy -= cost;
    data.unlockedCars.push(carId);
    data.selectedCar = carId;
    saveData(data);
    return { success: true, data };
  }

  function selectCar(carId) {
    const data = loadData();
    if (!data.unlockedCars.includes(carId)) return data;
    data.selectedCar = carId;
    saveData(data);
    return data;
  }

  function updateSettings(partialSettings) {
    const data = loadData();
    data.settings = {
      ...data.settings,
      ...partialSettings
    };
    saveData(data);
    return data;
  }

  function resetProgress() {
    const fresh = createDefaultData();
    saveData(fresh);
    return fresh;
  }

  global.LumaStorage = {
    loadData,
    saveData,
    recordRunResult,
    unlockCar,
    selectCar,
    updateSettings,
    resetProgress
  };
})(window);
