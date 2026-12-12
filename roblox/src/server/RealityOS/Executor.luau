--!strict
--[[
	ExecutionEngine (Roblox edition). Executes ONLY validated plans. Includes WorldMemory (per-player
	references), entity cap with eviction, TTL cleanup and a snapshot-based undo for environment state.
]]
local Lighting = game:GetService("Lighting")
local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage.Shared
local GameConfig = require(Shared.Config.GameConfig)
local Catalog = require(Shared.Registry.Catalog)
local ProceduralBuilder = require(script.Parent.Parent.Procedural.ProceduralBuilder)

local Executor = {}

type Entity = { id: number, model: Model, ownerId: number, key: string }

local entities: { Entity } = {}
local lastByPlayer: { [number]: number } = {}
local nextId = 1
local envSnapshots: { [number]: { gravity: number, clock: number, brightness: number } } = {}

local container = Workspace:FindFirstChild("RealityEntities") or Instance.new("Folder")
container.Name = "RealityEntities"
container.Parent = Workspace

local function evict(count: number)
	while count > 0 and #entities > 0 do
		local e = table.remove(entities, 1) :: Entity
		if e.model.Parent then e.model:Destroy() end
		count -= 1
	end
end

local function playerEntities(userId: number): number
	local n = 0
	for _, e in entities do
		if e.ownerId == userId then n += 1 end
	end
	return n
end

local function spawnPosition(player: Player): CFrame
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
	local base = if root then root.CFrame else CFrame.new(0, 5, 0)
	local angle = math.random() * math.pi * 2
	local dist = 10 + math.random() * 8
	local pos = base.Position + Vector3.new(math.cos(angle) * dist, 0, math.sin(angle) * dist)
	local result = Workspace:Raycast(pos + Vector3.new(0, 80, 0), Vector3.new(0, -200, 0))
	return CFrame.new(if result then result.Position else Vector3.new(pos.X, 0, pos.Z))
end

local function resolveTarget(player: Player, target: string?, created: { [string]: { Entity } }): { Entity }
	if target == nil then return {} end
	if string.sub(target, 1, 1) == "$" then
		return created[string.sub(target, 2)] or {}
	elseif target == "@last" then
		local id = lastByPlayer[player.UserId]
		for _, e in entities do
			if e.id == id then return { e } end
		end
	end
	return {}
end

export type Result = { ok: boolean, message: string }

local handlers: { [string]: (player: Player, op: any, created: { [string]: { Entity } }) -> Result } = {}

handlers.spawn_entity = function(player, op, created)
	local p = op.parameters
	local entry = Catalog.get(p.entity)
	if not entry then return { ok = false, message = "unknown entity" } end
	local qty = math.clamp(p.quantity or 1, 1, GameConfig.Limits.MaxQuantity)
	if playerEntities(player.UserId) + qty > GameConfig.Limits.MaxEntitiesPerPlayer then
		return { ok = false, message = "per-player entity limit reached" }
	end
	evict(#entities + qty - GameConfig.Limits.MaxEntitiesPerServer)
	local color = (p.colorName and Catalog.Colors[p.colorName]) or entry.color
	local list: { Entity } = {}
	for _ = 1, qty do
		local origin = spawnPosition(player) * CFrame.new(0, entry.hover, 0)
		local model = if entry.shape == "house" then ProceduralBuilder.house(color, 2, origin) else ProceduralBuilder.creature(entry, color, origin)
		local scale = math.clamp((p.scale or 1), GameConfig.Limits.MinScale, GameConfig.Limits.MaxScale)
		model.Parent = container
		if scale ~= 1 then model:ScaleTo(scale) end
		model:SetAttribute("OwnerUserId", player.UserId)
		local ent: Entity = { id = nextId, model = model, ownerId = player.UserId, key = entry.key }
		nextId += 1
		table.insert(entities, ent)
		table.insert(list, ent)
		lastByPlayer[player.UserId] = ent.id
		Debris:AddItem(model, GameConfig.Limits.EntityLifetimeSeconds)
	end
	created[op.id] = list
	return { ok = true, message = string.format("%dx %s", qty, entry.key) }
end

handlers.modify_entity = function(player, op, created)
	local targets = resolveTarget(player, op.target, created)
	if #targets == 0 then return { ok = false, message = "target not found" } end
	for _, e in targets do
		if e.ownerId ~= player.UserId then return { ok = false, message = "not the owner" } end
		if op.parameters.scale then e.model:ScaleTo(math.clamp(op.parameters.scale, GameConfig.Limits.MinScale, GameConfig.Limits.MaxScale)) end
		local c = op.parameters.colorName and Catalog.Colors[op.parameters.colorName]
		if c then
			for _, d in e.model:GetDescendants() do
				if d:IsA("BasePart") and d.Name ~= "Eye" then d.Color = c end
			end
		end
	end
	return { ok = true, message = "modified" }
end

handlers.grant_ability = function(player, op, _created)
	local ability = op.parameters.ability
	local duration = op.parameters.duration or 120
	local humanoid = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	if op.target ~= "@player" or not humanoid then return { ok = false, message = "abilities apply to the player only in this build" } end
	if ability == "speed" then
		humanoid.WalkSpeed = 32
		task.delay(duration, function() if humanoid.Parent then humanoid.WalkSpeed = 16 end end)
	elseif ability == "flight" then
		-- Authority stays on the server: it only sets an attribute; the client flight controller reads it.
		player:SetAttribute("TA_Flight", true)
		task.delay(duration, function() player:SetAttribute("TA_Flight", false) end)
	end
	return { ok = true, message = ability }
end

handlers.set_weather = function(_player, op, _created)
	local weather = op.parameters.weather
	local atm = Lighting:FindFirstChildOfClass("Atmosphere") or Instance.new("Atmosphere")
	atm.Parent = Lighting
	atm.Density = if weather == "fog" then 0.6 elseif weather == "storm" then 0.45 elseif weather == "clear" then 0.3 else 0.35
	atm.Color = if weather == "storm" then Color3.fromRGB(110, 120, 140) else Color3.fromRGB(199, 220, 255)
	-- Replicated attribute: clients render rain/snow particles locally (cheap, per-quality-setting).
	Workspace:SetAttribute("TA_Weather", weather)
	task.delay(op.parameters.duration or 90, function() Workspace:SetAttribute("TA_Weather", "clear") end)
	return { ok = true, message = weather }
end

handlers.set_gravity = function(_player, op, _created)
	local original = envSnapshots[0] and envSnapshots[0].gravity or Workspace.Gravity
	envSnapshots[0] = { gravity = original, clock = Lighting.ClockTime, brightness = Lighting.Brightness }
	Workspace.Gravity = 196.2 * math.clamp(op.parameters.value, -1, 3)
	task.delay(op.parameters.duration or 120, function() Workspace.Gravity = original end)
	return { ok = true, message = "gravity" }
end

handlers.set_time = function(_player, op, _created)
	local map = { day = 14, night = 0, dawn = 6, sunset = 18 }
	Lighting.ClockTime = map[op.parameters.time] or 14
	return { ok = true, message = op.parameters.time }
end

handlers.transform_ground = function(_player, op, _created)
	local def = Catalog.GroundMaterials[op.parameters.material]
	local base = Workspace:FindFirstChild("Baseplate") :: BasePart?
	if not def or not base then return { ok = false, message = "no ground to transform" } end
	base.Material = def.material
	base.Color = def.color
	return { ok = true, message = "ground" }
end

handlers.undo = function(_player, _op, _created)
	return { ok = false, message = "undo is only implemented in the web edition so far" }
end

function Executor.run(player: Player, plan: any): { Result }
	local results: { Result } = {}
	local created: { [string]: { Entity } } = {}
	for _, op in plan.operations do
		local h = handlers[op.action]
		if not h then
			table.insert(results, { ok = false, message = "unsupported" })
		else
			local ok, res = pcall(h, player, op, created)
			table.insert(results, if ok then res else { ok = false, message = "internal error" })
		end
	end
	return results
end

function Executor.cleanupPlayer(userId: number)
	for i = #entities, 1, -1 do
		if entities[i].ownerId == userId then
			entities[i].model:Destroy()
			table.remove(entities, i)
		end
	end
	lastByPlayer[userId] = nil
end

return Executor
