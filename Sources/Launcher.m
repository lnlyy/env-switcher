#import <Cocoa/Cocoa.h>
#import <ServiceManagement/ServiceManagement.h>
#import <string.h>

static BOOL isLoginItemEnabled() {
    return [SMAppService mainAppService].status == SMAppServiceStatusEnabled;
}

static BOOL setLoginItemEnabled(BOOL enabled) {
    SMAppService *service = [SMAppService mainAppService];
    if (enabled) {
        return [service registerAndReturnError:nil];
    }
    return [service unregisterAndReturnError:nil];
}

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc == 2 && strcmp(argv[1], "--login-item-status") == 0) {
            return isLoginItemEnabled() ? 0 : 1;
        }
        if (argc == 2 && strcmp(argv[1], "--enable-login-item") == 0) {
            return setLoginItemEnabled(YES) ? 0 : 1;
        }
        if (argc == 2 && strcmp(argv[1], "--disable-login-item") == 0) {
            return setLoginItemEnabled(NO) ? 0 : 1;
        }

        setenv("ENV_SWITCHER_LAUNCHER_PATH", [[[NSBundle mainBundle] executablePath] UTF8String], 1);

        NSBundle *bundle = [NSBundle mainBundle];
        NSString *scriptPath = [bundle pathForResource:@"EnvSwitcher" ofType:@"js"];
        if (scriptPath == nil) {
            return 1;
        }

        NSTask *task = [[NSTask alloc] init];
        [task setLaunchPath:@"/usr/bin/osascript"];
        [task setArguments:@[@"-l", @"JavaScript", scriptPath]];
        [task launch];
        [task waitUntilExit];
        return (int)[task terminationStatus];
    }
}
