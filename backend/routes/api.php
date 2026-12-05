<?php

use App\Http\Controllers\StoreKeyEventController;
use App\Http\Resources\DeviceResource;
use App\Http\Resources\KeyEventResource;
use App\Models\Device;
use Illuminate\Support\Facades\Route;

Route::get('/devices', function () {
    return DeviceResource::collection(
        Device::query()
            ->orderBy('id')
            ->get()
    );
});

Route::get('/devices/{device}/events', function (Device $device) {
    return KeyEventResource::collection(
        $device->keyEvents()
            ->orderBy('sequence_id')
            ->get()
    );
});

Route::post('/devices/{device}/events', StoreKeyEventController::class);
