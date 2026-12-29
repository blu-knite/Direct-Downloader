<?php

declare(strict_types=1);

namespace DirectDownloader;

use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;
use Illuminate\Support\Facades\Http;
use Pterodactyl\Exceptions\DisplayException;

/**
 * Follows a link's redirects on the Panel, so Wings receives the final address.
 * Wings does not follow redirects itself.
 *
 * The Panel makes these requests too, so every address is checked before it is
 * requested, and the connection is pinned to the checked IP to limit DNS rebinding.
 */
final class UrlResolver
{
    private const MAX_REDIRECTS = 10;

    // The identity Wings uses, so the redirects seen here are the ones Wings will see.
    private const USER_AGENT = 'Pterodactyl Panel (https://pterodactyl.io)';

    /** @return array{url: string, redirects: int, content_length: int} */
    public static function resolve(string $url): array
    {
        $current = self::validate($url);
        $redirects = 0;

        while (true) {
            // parse_url keeps brackets around IPv6 literals; the IP checks and CURLOPT_RESOLVE need them removed.
            $host = trim((string) parse_url($current, PHP_URL_HOST), '[]');
            $ip = self::checkedAddress($host);

            $response = Http::withHeaders(['User-Agent' => self::USER_AGENT])
                ->withOptions([
                    'allow_redirects' => false,
                    'stream' => true,
                    'connect_timeout' => 10,
                    'timeout' => 30,
                    'curl' => [CURLOPT_RESOLVE => [sprintf('%s:%d:%s', $host, self::port($current), $ip)]],
                ])
                ->get($current);

            $status = $response->status();
            $location = $response->header('Location');
            $length = $response->header('Content-Length');
            // Only the headers are needed here, so drop the body.
            $response->toPsrResponse()->getBody()->close();

            if ($status >= 300 && $status < 400 && $location !== '') {
                if (++$redirects > self::MAX_REDIRECTS) {
                    throw new DisplayException('This link redirects too many times to be pulled.');
                }

                $current = self::validate((string) UriResolver::resolve(new Uri($current), new Uri($location)));

                continue;
            }

            if ($status !== 200) {
                throw new DisplayException("This link answered with HTTP {$status}. Only a link that serves the file directly can be pulled.");
            }

            $contentLength = ctype_digit($length) ? (int) $length : 0;
            if ($contentLength < 1) {
                throw new DisplayException('This link did not report the file size, which is required to save the file.');
            }

            return ['url' => $current, 'redirects' => $redirects, 'content_length' => $contentLength];
        }
    }

    private static function validate(string $url): string
    {
        $parts = parse_url($url);
        if ($parts === false || ! isset($parts['scheme'], $parts['host'])
            || ! in_array(strtolower($parts["scheme"]), ['http', 'https'], true)
            || isset($parts['user']) || isset($parts['pass'])) {
            throw new DisplayException('Only HTTP or HTTPS links without a username or password can be pulled.');
        }

        return $url;
    }

    /** Returns one public IP for the host and refuses the host if any of its addresses is not public. */
    private static function checkedAddress(string $host): string
    {
        $ips = filter_var($host, FILTER_VALIDATE_IP) !== false
            ? [$host]
            : array_merge(
                array_column(dns_get_record($host, DNS_A) ?: [], 'ip'),
                array_column(dns_get_record($host, DNS_AAAA) ?: [], 'ipv6'),
            );

        if ($ips === []) {
            throw new DisplayException('The host of this link could not be resolved.');
        }

        foreach ($ips as $ip) {
            if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
                throw new DisplayException('This link points to a private or reserved address, which cannot be pulled.');
            }
        }

        return $ips[0];
    }

    private static function port(string $url): int
    {
        $parts = parse_url($url);

        return $parts['port'] ?? (($parts['scheme'] ?? '') === 'https' ? 443 : 80);
    }
}
