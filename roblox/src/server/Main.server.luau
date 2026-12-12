--!strict
-- Server bootstrap: the ONLY entry point for player ideas. Pipeline mirrors the web RealityOS:
-- validate input -> rate limit -> Roblox text filter -> interpret -> schema validate -> execute -> report.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextService = game:GetService("TextService")

local Shared = ReplicatedStorage.Shared
local GameConfig = require(Shared.Config.GameConfig)
local Network = require(Shared.Network)
local LocalInterpreter = require(Shared.RealityOS.LocalInterpreter)
local Validator = require(Shared.RealityOS.Validator)
local Executor = require(script.Parent.RealityOS.Executor)
local RateLimiter = require(script.Parent.Security.RateLimiter)
local DataService = require(script.Parent.Services.DataService)
local Monetization = require(script.Parent.Services.Monetization)

local submit = Network.remote("SubmitIdea")
local result = Network.remote("IdeaResult")

local lastGlobal: { [number]: number } = {}

local function reply(player: Player, status: string, message: string)
	result:FireClient(player, { status = status, message = message })
end

local function passesRobloxFilter(player: Player, text: string): boolean
	local ok, filtered = pcall(function()
		local r = TextService:FilterStringAsync(text, player.UserId, Enum.TextFilterContext.PublicChat)
		return r:GetNonChatStringForBroadcastAsync()
	end)
	-- Fail closed: if filtering is unavailable or alters the text, we do not process it.
	return ok and filtered == text
end

submit.OnServerEvent:Connect(function(player: Player, text: any)
	if type(text) ~= "string" or #text == 0 or #text > GameConfig.Limits.MaxTextLength then
		return reply(player, "rejected", "Invalid idea.")
	end
	if not RateLimiter.allow(player.UserId, GameConfig.Limits.RequestsPerTenSeconds, 10) then
		return reply(player, "rate_limited", "Too many requests, slow down!")
	end
	if not passesRobloxFilter(player, text) then
		return reply(player, "rejected", "That idea can't be used here.")
	end
	local plan = LocalInterpreter.interpret(text)
	if not plan then
		return reply(player, "incompatible", "I can't do that yet. Try: Create a giant purple cat")
	end
	local valid, err = Validator.validate(plan)
	if not valid then
		warn("[RealityOS] invalid plan:", err)
		return reply(player, "invalid", "The generated plan was blocked.")
	end
	local cooldown = if plan.scope == "global" then GameConfig.Limits.GlobalCooldown else GameConfig.Limits.PersonalCooldown
	local now = os.clock()
	if (lastGlobal[player.UserId] or -1e9) + cooldown > now and not player:GetAttribute("TA_SkipCooldown") then
		return reply(player, "cooldown", string.format("Wait %ds.", math.ceil((lastGlobal[player.UserId] + cooldown) - now)))
	end
	lastGlobal[player.UserId] = now
	player:SetAttribute("TA_SkipCooldown", nil)
	local results = Executor.run(player, plan)
	local okCount = 0
	local lines = {}
	for _, r in results do
		if r.ok then okCount += 1 end
		table.insert(lines, (if r.ok then "✔ " else "✘ ") .. r.message)
	end
	local status = if okCount == #results then "done" elseif okCount > 0 then "partial" else "failed"
	local profile = DataService.get(player)
	if profile and okCount > 0 then
		profile.xp += 10
		profile.coins += 2
	end
	reply(player, status, table.concat(lines, "\n"))
end)

Players.PlayerRemoving:Connect(function(p)
	RateLimiter.forget(p.UserId)
	lastGlobal[p.UserId] = nil
	Executor.cleanupPlayer(p.UserId)
end)

DataService.init()
Monetization.init()
print(string.format("[TYPE ANYTHING!] RealityOS %s ready", GameConfig.EngineVersion))
