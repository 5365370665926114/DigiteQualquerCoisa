--!strict
--[[
	Central configuration. Anything that depends on publishing (gamepass / developer product IDs) is 0 here:
	ZERO MEANS "NOT CONFIGURED" and the matching purchase is disabled. Never invent IDs.
	See docs/ROBLOX_SETUP.md for how to create them and paste the real values.
]]
local GameConfig = {
	EngineVersion = "1.0.0",
	PlanVersion = 1,

	Limits = {
		MaxTextLength = 240,
		MaxOperations = 14,
		MaxQuantity = 30,
		MaxEntitiesPerServer = 120,
		MaxEntitiesPerPlayer = 25,
		EntityLifetimeSeconds = 20 * 60,
		MinScale = 0.1,
		MaxScale = 20,
		PersonalCooldown = 2,
		GlobalCooldown = 10,
		RequestsPerTenSeconds = 8,
	},

	Gamepasses = {
		-- key = { id = <number, 0 = disabled>, suggestedPrice = <Robux, suggestion only>, name = <string> }
		VipCreator = { id = 0, suggestedPrice = 299, name = "VIP Creator" },
		CreatorPlus = { id = 0, suggestedPrice = 399, name = "Creator Plus" },
		WorldArchitect = { id = 0, suggestedPrice = 499, name = "World Architect" },
		CinematicStudio = { id = 0, suggestedPrice = 149, name = "Cinematic Studio" },
		CreatureMaster = { id = 0, suggestedPrice = 249, name = "Creature Master" },
		PriorityCreator = { id = 0, suggestedPrice = 199, name = "Priority Creator" },
		UltimateReality = { id = 0, suggestedPrice = 999, name = "Ultimate Reality" },
		ExtraSaveSlots = { id = 0, suggestedPrice = 99, name = "Extra Save Slots" },
		ExclusiveEffects = { id = 0, suggestedPrice = 99, name = "Exclusive Effects" },
	},

	DeveloperProducts = {
		-- grant = what the server gives after the receipt is durably recorded
		NextTurn = { id = 0, grant = { skipCooldown = true } },
		BonusEvent = { id = 0, grant = { extraEvents = 1 } },
		ExtendDuration = { id = 0, grant = { extendSeconds = 30 } },
		CoinsSmall = { id = 0, grant = { coins = 250 } },
		CoinsMedium = { id = 0, grant = { coins = 700 } },
	},
}

return GameConfig
