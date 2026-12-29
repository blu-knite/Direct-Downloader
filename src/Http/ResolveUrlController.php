<?php

declare(strict_types=1);

namespace DirectDownloader\Http;

use DirectDownloader\UrlResolver;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Pterodactyl\Enum\Permissions;
use Pterodactyl\Models\Server;

final class ResolveUrlController
{
    public function __invoke(Request $request, Server $server): JsonResponse
    {
        // Same rule as the native pull endpoint: the user must be able to create and update files.
        throw_unless(
            $request->user()->can(Permissions::FileCreate->value, $server)
            && $request->user()->can(Permissions::FileUpdate->value, $server),
            AuthorizationException::class,
        );

        $data = $request->validate(['url' => ['required', 'string', 'max:2048']]);

        return new JsonResponse(UrlResolver::resolve($data['url']));
    }
}
