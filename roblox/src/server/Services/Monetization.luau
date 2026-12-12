--!strict
--[[
	Monetization (MarketplaceService). Rules:
	  * IDs come ONLY from GameConfig; id == 0 means "not configured" => the purchase is disabled.
	  * The client sends a KEY ("VipCreator"), never an asset id.
	  * ProcessReceipt is idempotent: the PurchaseId is recorded in the profile BEFORE returning PurchaseGranted.
	  * If the profile cannot be saved (read-only session), we return NotProcessedYet so Roblox retries.
]]
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GameConfig = require(ReplicatedStorage.Shared.Config.GameConfig)
local Network = require(ReplicatedStorage.Shared.Network)
local DataService = require(script.Parent.DataService)

local Monetization = {}

local function productByRobloxId(id: number): (string?, { [string]: any }?)
	for name, def in GameConfig.DeveloperProducts do
		if def.id ~= 0 and def.id == id then return name, def end
	end
	return nil, nil
end

function Monetization.ownsPass(player: Player, key: string): boolean
	local def = GameConfig.Gamepasses[key]
	if not def or def.id == 0 then return false end
	local profile = DataService.get(player)
	if profile and profile.owned[key] then return true end
	local ok, owns = pcall(MarketplaceService.UserOwnsGamePassAsync, MarketplaceService, player.UserId, def.id)
	if ok and owns and profile then profile.owned[key] = true end
	return ok and owns == true
end

local function processReceipt(info: any): Enum.ProductPurchaseDecision
	local player = Players:GetPlayerByUserId(info.PlayerId)
	if not player then return Enum.ProductPurchaseDecision.NotProcessedYet end
	local profile = DataService.get(player)
	if not profile or not DataService.isPersistent(player) then return Enum.ProductPurchaseDecision.NotProcessedYet end
	local receiptKey = tostring(info.PurchaseId)
	if profile.receipts[receiptKey] then return Enum.ProductPurchaseDecision.PurchaseGranted end -- already granted
	local _name, def = productByRobloxId(info.ProductId)
	if not def then return Enum.ProductPurchaseDecision.NotProcessedYet end
	local grant = def.grant
	if grant.coins then profile.coins += grant.coins end
	if grant.skipCooldown then player:SetAttribute("TA_SkipCooldown", true) end
	if grant.extraEvents then player:SetAttribute("TA_ExtraEvents", (player:GetAttribute("TA_ExtraEvents") or 0) + grant.extraEvents) end
	profile.receipts[receiptKey] = true
	if not DataService.save(player, false) then
		profile.receipts[receiptKey] = nil -- could not persist: undo in memory and let Roblox retry later
		if grant.coins then profile.coins -= grant.coins end
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	return Enum.ProductPurchaseDecision.PurchaseGranted
end

function Monetization.init()
	MarketplaceService.ProcessReceipt = processReceipt
	local request = Network.remote("RequestPurchase")
	request.OnServerEvent:Connect(function(player: Player, kind: any, key: any)
		if type(kind) ~= "string" or type(key) ~= "string" or #key > 32 then return end
		if kind == "pass" then
			local def = GameConfig.Gamepasses[key]
			if def and def.id ~= 0 and not Monetization.ownsPass(player, key) then
				MarketplaceService:PromptGamePassPurchase(player, def.id)
			end
		elseif kind == "product" then
			local def = GameConfig.DeveloperProducts[key]
			if def and def.id ~= 0 then MarketplaceService:PromptProductPurchase(player, def.id) end
		end
	end)
	MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player: Player, passId: number, purchased: boolean)
		if not purchased then return end
		for key, def in GameConfig.Gamepasses do
			if def.id == passId then
				local profile = DataService.get(player)
				if profile then profile.owned[key] = true end
			end
		end
	end)
end

return Monetization
